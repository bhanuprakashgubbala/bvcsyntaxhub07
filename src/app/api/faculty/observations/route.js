import { NextResponse } from 'next/server';
import { db } from '@/lib/db';

export const dynamic = 'force-dynamic';

function formatDuration(seconds) {
  const s = Math.max(0, Math.round(Number(seconds) || 0));
  if (s <= 0) return null;
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (hrs > 0) return `${hrs}h ${String(mins).padStart(2, '0')}m ${String(secs).padStart(2, '0')}s`;
  if (mins > 0) return `${mins}m ${String(secs).padStart(2, '0')}s`;
  return `${secs}s`;
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const facultyId = searchParams.get('facultyId');
    const status = searchParams.get('status');
    const sectionId = searchParams.get('sectionId');
    const subjectId = searchParams.get('subjectId');

    if (!facultyId) {
      return NextResponse.json({ success: false, error: 'Faculty ID is required' }, { status: 400 });
    }

    // Resolve faculty user to support employeeId or email
    const facultyUser = await db.user.findFirst({
      where: {
        OR: [
          { id: facultyId },
          { employeeId: facultyId },
          { email: facultyId }
        ]
      }
    });

    const targetFacultyId = facultyUser ? facultyUser.id : facultyId;

    // Match observations where task was created by this faculty, directly assigned, or allocated
    const tasks = await db.task.findMany({
      where: {
        OR: [
          { facultyId: targetFacultyId },
          { facultyId }
        ]
      },
      select: { id: true }
    });
    const taskIds = tasks.map(t => t.id);

    const allocations = await db.facultyAllocation.findMany({
      where: {
        OR: [
          { facultyId: targetFacultyId },
          { facultyId }
        ]
      },
      select: { subjectId: true, sectionId: true }
    });

    const allocConditions = allocations.map(a => ({
      subjectId: a.subjectId,
      sectionId: a.sectionId
    }));

    const orConditions = [
      { facultyId: targetFacultyId },
      { facultyId }
    ];
    if (taskIds.length > 0) {
      orConditions.push({ taskId: { in: taskIds } });
    }
    if (allocConditions.length > 0) {
      orConditions.push(...allocConditions);
    }

    const where = {
      OR: orConditions,
      ...(status && status !== 'ALL' ? { status } : {}),
      ...(sectionId ? { sectionId } : {}),
      ...(subjectId ? { subjectId } : {})
    };

    const observations = await db.digitalObservation.findMany({
      where,
      include: {
        task: true,
        student: {
          select: { id: true, fullName: true, rollNumber: true, email: true, department: true }
        },
        subject: true,
        section: true,
        history: {
          orderBy: { submittedAt: 'desc' }
        }
      },
      orderBy: { submittedAt: 'desc' }
    });

    const enrichedObservations = observations.map((obs) => {
      let reportObj = null;
      if (obs.aiEvaluationReport) {
        try {
          reportObj = JSON.parse(obs.aiEvaluationReport);
        } catch {}
      }
      const tracking = reportObj?.timeTracking && typeof reportObj.timeTracking === 'object'
        ? reportObj.timeTracking
        : null;
      const activeSeconds = tracking ? Math.max(0, Math.round(Number(tracking.activeSeconds) || 0)) : 0;
      const totalElapsedSeconds = tracking ? Math.max(0, Math.round(Number(tracking.totalElapsedSeconds) || 0)) : 0;
      const formattedActive = formatDuration(activeSeconds);
      const formattedTotal = formatDuration(totalElapsedSeconds);
      return {
        ...obs,
        timeSpentSeconds: activeSeconds,
        totalElapsedSeconds,
        startedAt: tracking?.startedAt || null,
        timeTakenLabel: formattedActive || 'Not recorded',
        totalElapsedLabel: formattedTotal || null,
        timeTrackingSource: activeSeconds > 0 ? 'tracked' : 'not_recorded',
      };
    });

    // Compute faculty evaluation stats
    const totalSubmissions = enrichedObservations.length;
    const approvedCount = enrichedObservations.filter(o => o.status === 'APPROVED' || o.status === 'EVALUATED').length;
    const correctionCount = enrichedObservations.filter(o => o.status === 'CORRECTION_REQUIRED').length;
    const pendingCount = enrichedObservations.filter(o => o.status === 'SUBMITTED_FOR_EVALUATION' || o.status === 'RESUBMITTED' || o.status === 'SUBMITTED').length;

    return NextResponse.json({ 
      success: true, 
      stats: { totalSubmissions, approvedCount, correctionCount, pendingCount },
      observations: enrichedObservations
    });
  } catch (error) {
    console.error('Error fetching faculty observations:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
