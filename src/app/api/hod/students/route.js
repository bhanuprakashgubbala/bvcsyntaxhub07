import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { hashPassword, isCollegeEmail } from '@/lib/authCrypto';
import { formatBranchCode } from '@/lib/academicStructure';

export const dynamic = 'force-dynamic';

function isTenDigitPin(pwd) {
  return /^\d{10}$/.test(String(pwd || ''));
}

function generateTenDigitTempPassword() {
  let out = '';
  for (let i = 0; i < 10; i++) {
    out += crypto.randomInt(0, 10).toString();
  }
  return out;
}

function parseWs(raw) {
  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const search = (searchParams.get('search') || '').trim();
    const branch = (searchParams.get('branch') || '').trim();
    const academicYear = (searchParams.get('academicYear') || '').trim();
    const sectionId = (searchParams.get('sectionId') || '').trim();
    const accountStatusFilter = (searchParams.get('accountStatus') || '').trim().toUpperCase();
    const departmentOnly = searchParams.get('departmentOnly') === 'true';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.max(1, Math.min(500, parseInt(searchParams.get('limit') || '200', 10)));

    const where = {
      role: 'STUDENT',
      ...(departmentOnly ? { sectionId: { not: null } } : {}),
      ...(sectionId && sectionId !== 'ALL' ? { sectionId } : {}),
      ...(accountStatusFilter && accountStatusFilter !== 'ALL' ? { accountStatus: accountStatusFilter } : {}),
    };

    const rawStudentsAll = await db.user.findMany({
      where,
      select: {
        id: true,
        fullName: true,
        email: true,
        rollNumber: true,
        studentId: true,
        department: true,
        batchYear: true,
        phone: true,
        sectionId: true,
        accountStatus: true,
        mustChangePassword: true,
        createdAt: true,
        workspaceData: true,
        section: {
          select: {
            id: true,
            name: true,
            academicYear: true,
            yearOfStudy: true,
            semester: true,
            department: { select: { code: true, name: true } },
          },
        },
        _count: {
          select: { observations: true, submissions: true },
        },
      },
      orderBy: [{ createdAt: 'desc' }, { rollNumber: 'asc' }],
    });

    // Cross-DB (SQLite + PostgreSQL) case-insensitive filtering
    const branchLower = branch && branch !== 'ALL' ? branch.toLowerCase() : '';
    const yearLower = academicYear && academicYear !== 'ALL' ? academicYear.toLowerCase() : '';
    const searchLower = search ? search.toLowerCase() : '';

    const filteredStudents = rawStudentsAll.filter(st => {
      if (branchLower) {
        const deptStr = (st.department || '').toLowerCase();
        const secName = (st.section?.name || '').toLowerCase();
        if (!deptStr.includes(branchLower) && !secName.includes(branchLower)) return false;
      }
      if (yearLower) {
        const batch = (st.batchYear || '').toLowerCase();
        const yos = (st.section?.yearOfStudy || '').toLowerCase();
        const secName = (st.section?.name || '').toLowerCase();
        if (!batch.includes(yearLower) && yos !== yearLower && !secName.startsWith(yearLower)) return false;
      }
      if (searchLower) {
        const haystack = [
          st.rollNumber || '',
          st.studentId || '',
          st.fullName || '',
          st.email || '',
        ].join(' ').toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }
      return true;
    });

    const total = filteredStudents.length;
    const rawStudents = filteredStudents.slice((page - 1) * limit, (page - 1) * limit + limit);

    const students = rawStudents.map(st => {
      const ws = parseWs(st.workspaceData);
      const status = st.accountStatus || ws.accountStatus || 'ACTIVE';
      const mustChange = st.mustChangePassword || ws.mustChangePassword === true;

      return {
        id: st.id,
        fullName: st.fullName,
        email: st.email,
        rollNumber: st.rollNumber || st.studentId || 'N/A',
        department: st.section?.department?.code || st.department || 'Unassigned',
        batchYear: st.section?.academicYear || st.batchYear || '2025-2026',
        yearOfStudy: st.section?.yearOfStudy || '',
        phone: st.phone || '',
        sectionId: st.sectionId,
        sectionName: st.section?.name || 'Unassigned',
        semester: st.section?.semester || '',
        passwordStatus: ws.passwordStatus || (mustChange ? 'INITIAL_PENDING' : 'PASSWORD_CHANGED'),
        mustChangePassword: mustChange,
        accountStatus: status,
        observationsCount: st._count?.observations || 0,
        submissionsCount: st._count?.submissions || 0,
        createdAt: st.createdAt,
      };
    });

    return NextResponse.json({
      success: true,
      students,
      total,
      page,
      totalPages: Math.ceil(total / limit),
    });
  } catch (error) {
    console.error('Error fetching students:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      fullName,
      email,
      rollNumber,
      registerNumber,
      sectionId,
      department,
      academicYear,
      semester,
      password,
      confirmPassword,
      phone,
      accountStatus = 'ACTIVE',
    } = body;

    const rawRoll = String(registerNumber || rollNumber || '').trim().toUpperCase();
    const rawName = String(fullName || '').trim();
    const rawPassword = String(password || '').trim();

    if (!rawName || !rawRoll) {
      return NextResponse.json(
        { success: false, error: 'Student register number and full name are required.' },
        { status: 400 }
      );
    }

    if (!sectionId) {
      return NextResponse.json(
        { success: false, error: 'Please select an active registered section for this student.' },
        { status: 400 }
      );
    }

    if (!isTenDigitPin(rawPassword)) {
      return NextResponse.json(
        { success: false, error: 'Student password must be exactly 10 numeric digits.' },
        { status: 400 }
      );
    }

    if (confirmPassword !== undefined && String(confirmPassword).trim() !== rawPassword) {
      return NextResponse.json(
        { success: false, error: 'Password and confirm password do not match.' },
        { status: 400 }
      );
    }

    const rawEmail = String(email || `${rawRoll.toLowerCase()}@bvcgroup.in`).trim().toLowerCase();
    if (!isCollegeEmail(rawEmail)) {
      return NextResponse.json(
        { success: false, error: `Invalid college email '${rawEmail}'. Must end with @bvcgroup.in.` },
        { status: 400 }
      );
    }

    const [dupEmail, dupRoll, targetSection] = await Promise.all([
      db.user.findUnique({ where: { email: rawEmail } }),
      db.user.findFirst({ where: { OR: [{ rollNumber: rawRoll }, { studentId: rawRoll }] } }),
      db.section.findUnique({ where: { id: sectionId }, include: { department: true } }),
    ]);

    if (dupEmail) {
      return NextResponse.json({ success: false, error: `Student with email '${rawEmail}' already exists.` }, { status: 409 });
    }
    if (dupRoll) {
      return NextResponse.json({ success: false, error: `Register number '${rawRoll}' is already registered.` }, { status: 409 });
    }
    if (!targetSection) {
      return NextResponse.json({ success: false, error: 'Selected section does not exist. Please register the class first.' }, { status: 404 });
    }
    if (!targetSection.isActive) {
      return NextResponse.json({ success: false, error: `Section "${targetSection.name}" is inactive.` }, { status: 400 });
    }

    const hashedPassword = await hashPassword(rawPassword);
    const cleanStatus = accountStatus === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const resolvedDeptCode = targetSection.department?.code || formatBranchCode(department || 'CSE');

    const workspaceData = JSON.stringify({
      mustChangePassword: true,
      passwordStatus: 'INITIAL_PENDING',
      accountStatus: cleanStatus,
      createdAt: new Date().toISOString(),
    });

    const student = await db.$transaction(async (tx) => {
      const created = await tx.user.create({
        data: {
          fullName: rawName,
          email: rawEmail,
          password: hashedPassword,
          rollNumber: rawRoll,
          studentId: rawRoll,
          role: 'STUDENT',
          sectionId: targetSection.id,
          department: `${resolvedDeptCode} Department`,
          batchYear: academicYear || targetSection.academicYear,
          phone: phone ? String(phone).trim() : null,
          college: 'BVCEC',
          organization: 'Bonam Venkatachalam Engineering College',
          accountStatus: cleanStatus,
          mustChangePassword: true,
          sessionVersion: 1,
          workspaceData,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          rollNumber: true,
          studentId: true,
          department: true,
          batchYear: true,
          sectionId: true,
          accountStatus: true,
          mustChangePassword: true,
          createdAt: true,
          section: {
            select: { id: true, name: true, academicYear: true, yearOfStudy: true, semester: true },
          },
        },
      });

      await tx.auditLog.create({
        data: {
          userId: created.id,
          role: 'HOD',
          action: 'STUDENT_REGISTERED',
          details: `Registered student ${created.fullName} (${created.rollNumber}) in section ${targetSection.name} (${semester || targetSection.semester}).`,
        },
      }).catch(() => null);

      return created;
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json({
      success: true,
      student: {
        ...student,
        sectionName: student.section?.name || targetSection.name,
        semester: student.section?.semester || targetSection.semester,
        yearOfStudy: student.section?.yearOfStudy || targetSection.yearOfStudy,
      },
      message: `Student ${student.fullName} (${student.rollNumber}) registered in ${targetSection.name}.`,
    });
  } catch (error) {
    console.error('Error creating student:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const body = await req.json();
    const {
      id,
      action,
      fullName,
      email,
      rollNumber,
      registerNumber,
      department,
      batchYear,
      sectionId,
      phone,
      accountStatus,
      newPassword,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Student ID is required.' }, { status: 400 });
    }

    const student = await db.user.findUnique({ where: { id } });
    if (!student || student.role !== 'STUDENT') {
      return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
    }

    const ws = parseWs(student.workspaceData);

    if (action === 'RESET_PASSWORD') {
      const candidate = String(newPassword || '').trim();
      const tempPwd = candidate ? candidate : generateTenDigitTempPassword();
      if (!isTenDigitPin(tempPwd)) {
        return NextResponse.json(
          { success: false, error: 'Temporary password must be exactly 10 numeric digits.' },
          { status: 400 }
        );
      }

      const hashedPassword = await hashPassword(tempPwd);
      delete ws.initialPassword;
      ws.mustChangePassword = true;
      ws.passwordStatus = 'RESET_REQUIRED';
      ws.passwordResetAt = new Date().toISOString();

      await db.user.update({
        where: { id },
        data: {
          password: hashedPassword,
          mustChangePassword: true,
          sessionVersion: (student.sessionVersion || 1) + 1,
          workspaceData: JSON.stringify(ws),
        },
      });

      await db.auditLog.create({
        data: {
          userId: id,
          role: 'HOD',
          action: 'STUDENT_PASSWORD_RESET',
          details: `HOD reset credentials and revoked sessions for student ${student.fullName} (${student.rollNumber || student.email}).`,
        },
      }).catch(() => null);

      return NextResponse.json({
        success: true,
        temporaryPassword: tempPwd,
        message: `Password reset for ${student.fullName}. Existing sessions revoked.`,
      });
    }

    if (action === 'TOGGLE_STATUS') {
      const currentStatus = student.accountStatus || ws.accountStatus || 'ACTIVE';
      const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      ws.accountStatus = newStatus;

      await db.user.update({
        where: { id },
        data: {
          accountStatus: newStatus,
          sessionVersion: newStatus === 'INACTIVE' ? (student.sessionVersion || 1) + 1 : student.sessionVersion,
          workspaceData: JSON.stringify(ws),
        },
      });

      return NextResponse.json({
        success: true,
        accountStatus: newStatus,
        message: `Student account set to ${newStatus}.`,
      });
    }

    const updateData = {};
    if (fullName && String(fullName).trim()) updateData.fullName = String(fullName).trim();

    const nextRoll = String(registerNumber || rollNumber || '').trim().toUpperCase();
    if (nextRoll) {
      const dupRoll = await db.user.findFirst({
        where: {
          OR: [{ rollNumber: nextRoll }, { studentId: nextRoll }],
          NOT: { id },
        },
      });
      if (dupRoll) {
        return NextResponse.json({ success: false, error: `Register number '${nextRoll}' is already assigned.` }, { status: 409 });
      }
      updateData.rollNumber = nextRoll;
      updateData.studentId = nextRoll;
    }

    if (email && String(email).trim()) {
      const nextEmail = String(email).trim().toLowerCase();
      const dupEmail = await db.user.findFirst({ where: { email: nextEmail, NOT: { id } } });
      if (dupEmail) {
        return NextResponse.json({ success: false, error: 'Another account already uses this email.' }, { status: 409 });
      }
      updateData.email = nextEmail;
    }

    if (sectionId) {
      const targetSec = await db.section.findUnique({ where: { id: sectionId }, include: { department: true } });
      if (!targetSec) {
        return NextResponse.json({ success: false, error: 'Selected section does not exist.' }, { status: 404 });
      }
      updateData.sectionId = targetSec.id;
      updateData.department = `${targetSec.department?.code || formatBranchCode(department || 'CSE')} Department`;
      updateData.batchYear = batchYear || targetSec.academicYear;
    } else if (department) {
      updateData.department = String(department).trim();
    }

    if (batchYear && !updateData.batchYear) updateData.batchYear = String(batchYear).trim();
    if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;
    if (accountStatus === 'ACTIVE' || accountStatus === 'INACTIVE') {
      updateData.accountStatus = accountStatus;
      ws.accountStatus = accountStatus;
      if (accountStatus === 'INACTIVE') {
        updateData.sessionVersion = (student.sessionVersion || 1) + 1;
      }
      updateData.workspaceData = JSON.stringify(ws);
    }

    const updated = await db.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        fullName: true,
        email: true,
        rollNumber: true,
        studentId: true,
        department: true,
        batchYear: true,
        sectionId: true,
        accountStatus: true,
        mustChangePassword: true,
        createdAt: true,
        section: {
          select: { id: true, name: true, academicYear: true, yearOfStudy: true, semester: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      student: {
        ...updated,
        sectionName: updated.section?.name || 'Unassigned',
        semester: updated.section?.semester || '',
        yearOfStudy: updated.section?.yearOfStudy || '',
      },
      message: `Student ${updated.fullName} updated successfully.`,
    });
  } catch (error) {
    console.error('Error updating student:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'Student ID is required.' }, { status: 400 });

    const student = await db.user.findUnique({ where: { id } });
    if (!student || student.role !== 'STUDENT') {
      return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      await tx.digitalObservation.deleteMany({ where: { studentId: id } });
      await tx.submission.deleteMany({ where: { userId: id } });
      await tx.user.delete({ where: { id } });
    }, { maxWait: 10000, timeout: 30000 });

    await db.auditLog.create({
      data: {
        role: 'HOD',
        action: 'STUDENT_DELETED',
        details: `Deleted student account: ${student.fullName} (${student.rollNumber || student.email})`,
      },
    }).catch(() => null);

    return NextResponse.json({ success: true, message: `Student ${student.fullName} removed.` });
  } catch (error) {
    console.error('Error deleting student:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
