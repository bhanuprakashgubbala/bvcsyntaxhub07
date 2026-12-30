import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  try {
    const body = await req.json();
    const { 
      observationId, 
      marksAwarded, 
      feedback, 
      facultyRemarks,
      action = 'APPROVED', // 'APPROVED' | 'MODIFIED' | 'CORRECTION_REQUIRED' | 'REJECTED'
      facultyId,
      marksBreakdown
    } = body;

    if (!observationId) {
      return NextResponse.json({ success: false, error: 'Observation ID is required' }, { status: 400 });
    }

    const obs = await db.digitalObservation.findUnique({
      where: { id: observationId },
      include: { task: true, student: true }
    });

    if (!obs) {
      return NextResponse.json({ success: false, error: 'Observation not found' }, { status: 404 });
    }

    // Determine task maximum marks and strictly numeric awarded marks
    const maxMarks = Number(obs.task?.maxMarks) > 0
      ? Number(obs.task.maxMarks)
      : (Number(marksBreakdown?.maxTotal) > 0 ? Number(marksBreakdown.maxTotal) : 20);
    let finalStatus = 'APPROVED';
    let finalMarks = 0;

    const sumNumericRecord = (record) =>
      Object.entries(record).reduce((acc, [key, val]) => {
        if (key === 'total' || key === 'maxTotal' || key === 'percentage') return acc;
        if (val !== null && val !== undefined && typeof val !== 'object') {
          const num = Number(val);
          if (Number.isFinite(num)) return acc + num;
        }
        return acc;
      }, 0);

    if (action === 'REJECTED') {
      finalMarks = 0;
    } else if (marksAwarded !== undefined && marksAwarded !== null && marksAwarded !== '' && Number.isFinite(Number(marksAwarded))) {
      finalMarks = Number(Number(marksAwarded).toFixed(2));
    } else if (marksBreakdown && typeof marksBreakdown === 'object' && !Array.isArray(marksBreakdown)) {
      if (marksBreakdown.categoryScores && typeof marksBreakdown.categoryScores === 'object' && !Array.isArray(marksBreakdown.categoryScores)) {
        finalMarks = Number(sumNumericRecord(marksBreakdown.categoryScores).toFixed(2));
      } else if (Array.isArray(marksBreakdown.categories)) {
        finalMarks = Number(marksBreakdown.categories.reduce((acc, c) => acc + (Number(c?.score) || 0), 0).toFixed(2));
      } else {
        finalMarks = Number(sumNumericRecord(marksBreakdown).toFixed(2));
      }
    } else {
      finalMarks = Number(obs.aiRecommendedMarks || 0);
    }

    if (!Number.isFinite(finalMarks) || finalMarks < 0) {
      return NextResponse.json({ success: false, error: 'Marks cannot be negative or invalid.' }, { status: 400 });
    }
    if (action === 'CORRECTION_REQUIRED') {
      finalMarks = Math.min(finalMarks, maxMarks);
    } else if (action !== 'REJECTED' && finalMarks > maxMarks) {
      return NextResponse.json({ success: false, error: `Awarded marks (${finalMarks}) cannot exceed maximum marks (${maxMarks}).` }, { status: 400 });
    }

    const finalRemarks = facultyRemarks || feedback || obs.facultyRemarks || '';

    if (action === 'CORRECTION_REQUIRED') {
      finalStatus = 'CORRECTION_REQUIRED';
    } else if (action === 'REJECTED') {
      finalStatus = 'REJECTED';
      finalMarks = 0;
    } else if (action === 'MODIFIED') {
      finalStatus = 'APPROVED';
    } else {
      finalStatus = 'APPROVED';
    }

    let validFacultyId = obs.facultyId || obs.task?.facultyId;
    if (facultyId) {
      const facultyUser = await db.user.findUnique({ where: { id: facultyId }, select: { id: true } });
      if (facultyUser) {
        validFacultyId = facultyUser.id;
      }
    }

    let updatedReport = obs.aiEvaluationReport;
    if (marksBreakdown) {
      try {
        const parsedReport = updatedReport ? JSON.parse(updatedReport) : {};
        parsedReport.facultyEvaluation = {
          evaluator: 'FACULTY_MANUAL',
          marksBreakdown: marksBreakdown,
          total: finalMarks,
          facultyId: validFacultyId,
          evaluatedAt: new Date().toISOString()
        };
        updatedReport = JSON.stringify(parsedReport);
      } catch (e) {
        updatedReport = JSON.stringify({ facultyEvaluation: { marksBreakdown, total: finalMarks } });
      }
    }

    const updated = await db.digitalObservation.update({
      where: { id: observationId },
      data: {
        marksAwarded: Math.round(finalMarks),
        facultyFinalMarks: finalMarks,
        feedback: finalRemarks,
        facultyRemarks: finalRemarks,
        facultyAction: action,
        status: finalStatus,
        evaluatedAt: new Date(),
        aiEvaluationReport: updatedReport,
        ...(validFacultyId ? { facultyId: validFacultyId } : {})
      },
      include: {
        task: true,
        student: {
          select: { id: true, fullName: true, rollNumber: true, email: true }
        },
        section: true,
        subject: true
      }
    });

    // Record in ObservationHistory
    const historyCount = await db.observationHistory.count({
      where: { observationId: obs.id }
    });

    await db.observationHistory.create({
      data: {
        observationId: obs.id,
        version: historyCount + 1,
        action: action,
        aim: obs.aim,
        algorithm: obs.algorithm,
        programCode: obs.programCode,
        executionOutput: obs.executionOutput,
        result: obs.result,
        studentRemarks: obs.studentRemarks,
        executedCodeSnapshot: obs.executedCodeSnapshot,
        executedOutputSnapshot: obs.executedOutputSnapshot,
        hasManualModifications: obs.hasManualModifications,
        aiRecommendedMarks: obs.aiRecommendedMarks,
        aiEvaluationReport: obs.aiEvaluationReport,
        facultyFinalMarks: finalMarks,
        facultyRemarks: finalRemarks,
        status: finalStatus
      }
    }).catch(err => console.error("Error creating observation history:", err));

    // Update student totalPoints by delta so re-evaluations never double-count points
    const prevAwarded = obs.status === 'APPROVED' ? Math.round(obs.facultyFinalMarks ?? obs.marksAwarded ?? 0) : 0;
    const nextAwarded = finalStatus === 'APPROVED' ? Math.round(finalMarks) : 0;
    const pointsDelta = nextAwarded - prevAwarded;
    if (pointsDelta !== 0) {
      await db.user.update({
        where: { id: obs.studentId },
        data: {
          totalPoints: { increment: pointsDelta }
        }
      }).catch(() => {});
    }

    // Audit Log
    if (validFacultyId) {
      await db.auditLog.create({
        data: {
          userId: validFacultyId,
          role: 'FACULTY',
          action: `OBSERVATION_${action}`,
          details: `Faculty ${action} observation for ${obs.student?.fullName} (Exp ${obs.experimentNumber}). Marks: ${finalMarks}/${maxMarks}. Remarks: ${finalRemarks}`
        }
      }).catch(() => {});
    }

    return NextResponse.json({ 
      success: true, 
      message: `Observation evaluation saved with status: ${finalStatus}`,
      observation: updated 
    });
  } catch (error) {
    console.error('Error evaluating observation:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
