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

async function resolveOrCreateSubject(tx, name, departmentId) {
  const cleanName = String(name || '').trim();
  if (!cleanName) throw new Error('Subject or lab name is required for allocation.');
  let sub = await tx.subject.findFirst({ where: { name: cleanName } });
  if (!sub) {
    const slug = cleanName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'SUB';
    let code = slug;
    const taken = await tx.subject.findUnique({ where: { code } });
    if (taken) code = `${slug}-${crypto.randomInt(100, 999)}`;
    sub = await tx.subject.create({
      data: {
        code,
        name: cleanName,
        departmentId: departmentId || null,
      },
    });
  }
  return sub;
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
    const department = (searchParams.get('department') || '').trim();
    const allocationStatus = (searchParams.get('allocationStatus') || '').trim().toUpperCase();
    const accountStatusFilter = (searchParams.get('accountStatus') || '').trim().toUpperCase();

    const facultiesAll = await db.user.findMany({
      where: {
        role: 'FACULTY',
      },
      select: {
        id: true,
        fullName: true,
        email: true,
        employeeId: true,
        phone: true,
        department: true,
        accountStatus: true,
        mustChangePassword: true,
        sessionVersion: true,
        createdAt: true,
        workspaceData: true,
        allocations: {
          where: { isActive: true },
          include: {
            subject: true,
            lab: true,
            section: {
              include: {
                _count: { select: { students: true } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
        createdTasks: {
          select: { id: true, title: true, sectionId: true, subjectId: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    // Cross-DB (SQLite + PostgreSQL) case-insensitive filtering
    const deptLower = department && department !== 'ALL' ? department.toLowerCase() : '';
    const searchLower = search ? search.toLowerCase() : '';
    const facultiesRaw = facultiesAll.filter(f => {
      if (deptLower && !(f.department || '').toLowerCase().includes(deptLower)) return false;
      if (searchLower) {
        const haystack = [f.fullName || '', f.email || '', f.employeeId || '', f.phone || ''].join(' ').toLowerCase();
        if (!haystack.includes(searchLower)) return false;
      }
      return true;
    });

    const faculties = facultiesRaw.map(f => {
      const ws = parseWs(f.workspaceData);
      const status = f.accountStatus || ws.accountStatus || 'ACTIVE';
      const mustChange = f.mustChangePassword || ws.mustChangePassword === true;
      const passwordStatus = ws.passwordStatus || (mustChange ? 'INITIAL_PENDING' : 'PASSWORD_CHANGED');

      const sectionMap = new Map();
      for (const a of f.allocations || []) {
        if (a.section) sectionMap.set(a.section.id, a.section);
      }
      const assignedSections = Array.from(sectionMap.values()).map(s => s.name);
      const assignedStudentsCount = Array.from(sectionMap.values()).reduce(
        (sum, s) => sum + (s._count?.students || 0),
        0
      );

      return {
        id: f.id,
        fullName: f.fullName,
        email: f.email,
        employeeId: f.employeeId || 'N/A',
        phone: f.phone || '',
        department: f.department || 'Computer Science & Engineering',
        designation: ws.designation || 'Assistant Professor',
        assignedSections,
        assignedStudentsCount,
        allocationStatus: assignedSections.length > 0 ? 'Allocated' : 'Unallocated',
        allocations: (f.allocations || []).map(a => ({
          id: a.id,
          sectionId: a.sectionId,
          labId: a.labId,
          subjectId: a.subjectId,
          academicYear: a.academicYear,
          isActive: a.isActive,
          section: a.section ? { id: a.section.id, name: a.section.name, semester: a.section.semester, yearOfStudy: a.section.yearOfStudy, academicYear: a.section.academicYear } : null,
          lab: a.lab ? { id: a.lab.id, name: a.lab.name, code: a.lab.code } : null,
          subject: a.subject ? { id: a.subject.id, name: a.subject.name, code: a.subject.code } : null,
        })),
        tasksCount: f.createdTasks?.length || 0,
        passwordStatus,
        mustChangePassword: mustChange,
        accountStatus: status,
        createdAt: f.createdAt,
      };
    });

    const filtered = faculties.filter(f => {
      if (allocationStatus && allocationStatus !== 'ALL' && f.allocationStatus.toUpperCase() !== allocationStatus) {
        return false;
      }
      if (accountStatusFilter && accountStatusFilter !== 'ALL' && f.accountStatus.toUpperCase() !== accountStatusFilter) {
        return false;
      }
      return true;
    });

    return NextResponse.json({
      success: true,
      faculties: filtered,
      total: filtered.length,
    });
  } catch (error) {
    console.error('Error fetching faculty:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    const {
      fullName,
      email,
      phone,
      employeeId,
      department = 'CSE',
      designation = 'Assistant Professor',
      password,
      confirmPassword,
      accountStatus = 'ACTIVE',
      allocations = [],
    } = body;

    const rawName = String(fullName || '').trim();
    const rawEmpId = String(employeeId || '').trim().toUpperCase();
    const rawPhone = String(phone || '').trim().replace(/\D/g, '');
    const rawPassword = String(password || '').trim();

    if (!rawName || !rawEmpId) {
      return NextResponse.json(
        { success: false, error: 'Faculty ID and full name are required.' },
        { status: 400 }
      );
    }

    if (!isTenDigitPin(rawPassword)) {
      return NextResponse.json(
        { success: false, error: 'Faculty password must be exactly 10 numeric digits.' },
        { status: 400 }
      );
    }

    if (confirmPassword !== undefined && String(confirmPassword).trim() !== rawPassword) {
      return NextResponse.json(
        { success: false, error: 'Password and confirm password do not match.' },
        { status: 400 }
      );
    }

    const safeEmpSlug = rawEmpId.toLowerCase().replace(/[^a-z0-9._-]/g, '');
    const trimmedEmail = String(email || `${safeEmpSlug}@bvcgroup.in`).trim().toLowerCase();
    const normalizedEmail = trimmedEmail.includes('@') ? trimmedEmail : `${trimmedEmail}@bvcgroup.in`;

    if (!isCollegeEmail(normalizedEmail)) {
      return NextResponse.json(
        { success: false, error: `Invalid college email '${normalizedEmail}'. Must end with @bvcgroup.in.` },
        { status: 400 }
      );
    }

    const [dupEmail, dupEmp] = await Promise.all([
      db.user.findUnique({ where: { email: normalizedEmail } }),
      db.user.findFirst({ where: { employeeId: rawEmpId } }),
    ]);

    if (dupEmail) {
      return NextResponse.json({ success: false, error: `An account with email '${normalizedEmail}' already exists.` }, { status: 409 });
    }
    if (dupEmp) {
      return NextResponse.json({ success: false, error: `Faculty ID '${rawEmpId}' is already registered.` }, { status: 409 });
    }

    const validAllocsInput = (Array.isArray(allocations) ? allocations : [])
      .filter(a => a && a.sectionId && (a.labId || a.subjectName));

    const hashedPassword = await hashPassword(rawPassword);
    const cleanStatus = accountStatus === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';

    const workspaceData = JSON.stringify({
      mustChangePassword: true,
      passwordStatus: 'INITIAL_PENDING',
      accountStatus: cleanStatus,
      designation: String(designation || 'Assistant Professor').trim(),
      createdAt: new Date().toISOString(),
    });

    const result = await db.$transaction(async (tx) => {
      const faculty = await tx.user.create({
        data: {
          fullName: rawName,
          email: normalizedEmail,
          password: hashedPassword,
          role: 'FACULTY',
          employeeId: rawEmpId,
          phone: rawPhone || null,
          department: `${formatBranchCode(department)} Department`,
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
          employeeId: true,
          phone: true,
          department: true,
          accountStatus: true,
          mustChangePassword: true,
          createdAt: true,
        },
      });

      const createdAllocations = [];
      const seenKey = new Set();

      for (const item of validAllocsInput) {
        const sec = await tx.section.findUnique({ where: { id: item.sectionId } });
        if (!sec) throw new Error('One of the selected sections does not exist.');
        if (!sec.isActive) throw new Error(`Section "${sec.name}" is inactive and cannot receive new allocations.`);

        let lab = null;
        if (item.labId) {
          lab = await tx.lab.findUnique({ where: { id: item.labId } });
          if (!lab || lab.sectionId !== sec.id) {
            throw new Error(`Selected lab does not belong to section "${sec.name}".`);
          }
          if (!lab.isActive) throw new Error(`Lab "${lab.name}" is inactive.`);
        }

        const subjectLabel = String(item.subjectName || lab?.name || '').trim();
        const subject = await resolveOrCreateSubject(tx, subjectLabel, sec.departmentId);

        const dedupKey = `${sec.id}|${lab?.id || ''}|${subject.id}|${sec.academicYear}`;
        if (seenKey.has(dedupKey)) continue;
        seenKey.add(dedupKey);

        const existingAlloc = await tx.facultyAllocation.findFirst({
          where: {
            facultyId: faculty.id,
            subjectId: subject.id,
            sectionId: sec.id,
            academicYear: sec.academicYear,
          },
        });
        if (existingAlloc) continue;

        const createdAlloc = await tx.facultyAllocation.create({
          data: {
            facultyId: faculty.id,
            subjectId: subject.id,
            sectionId: sec.id,
            labId: lab ? lab.id : null,
            academicYear: sec.academicYear,
            isActive: true,
          },
          include: {
            section: true,
            lab: true,
            subject: true,
          },
        });
        createdAllocations.push(createdAlloc);
      }

      return { faculty, allocations: createdAllocations };
    }, { maxWait: 10000, timeout: 30000 });

    await db.auditLog.create({
      data: {
        userId: result.faculty.id,
        role: 'HOD',
        action: 'FACULTY_REGISTERED',
        details: `Registered faculty ${result.faculty.fullName} (${result.faculty.employeeId}) with ${result.allocations.length} allocation(s).`,
      },
    }).catch(() => null);

    return NextResponse.json({
      success: true,
      faculty: { ...result.faculty, allocations: result.allocations },
      message: `Faculty ${result.faculty.fullName} (${result.faculty.employeeId}) registered with ${result.allocations.length} allocation(s).`,
    });
  } catch (error) {
    console.error('Error creating faculty:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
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
      employeeId,
      phone,
      department,
      designation,
      accountStatus,
      newPassword,
      allocations,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Faculty ID is required.' }, { status: 400 });
    }

    const faculty = await db.user.findUnique({ where: { id } });
    if (!faculty || faculty.role !== 'FACULTY') {
      return NextResponse.json({ success: false, error: 'Faculty not found.' }, { status: 404 });
    }

    const ws = parseWs(faculty.workspaceData);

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
          sessionVersion: (faculty.sessionVersion || 1) + 1,
          workspaceData: JSON.stringify(ws),
        },
      });

      await db.auditLog.create({
        data: {
          userId: id,
          role: 'HOD',
          action: 'FACULTY_PASSWORD_RESET',
          details: `HOD reset credentials and revoked sessions for faculty ${faculty.fullName} (${faculty.employeeId}).`,
        },
      }).catch(() => null);

      return NextResponse.json({
        success: true,
        temporaryPassword: tempPwd,
        message: `Password reset for ${faculty.fullName}. Existing sessions revoked; password change required on next login.`,
      });
    }

    if (action === 'TOGGLE_STATUS') {
      const currentStatus = faculty.accountStatus || ws.accountStatus || 'ACTIVE';
      const newStatus = currentStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
      ws.accountStatus = newStatus;

      await db.user.update({
        where: { id },
        data: {
          accountStatus: newStatus,
          sessionVersion: newStatus === 'INACTIVE' ? (faculty.sessionVersion || 1) + 1 : faculty.sessionVersion,
          workspaceData: JSON.stringify(ws),
        },
      });

      return NextResponse.json({
        success: true,
        accountStatus: newStatus,
        message: `Faculty account set to ${newStatus}.`,
      });
    }

    const updateData = {};
    if (fullName && String(fullName).trim()) updateData.fullName = String(fullName).trim();
    if (employeeId && String(employeeId).trim()) {
      const nextEmpId = String(employeeId).trim().toUpperCase();
      const dupEmp = await db.user.findFirst({ where: { employeeId: nextEmpId, NOT: { id } } });
      if (dupEmp) {
        return NextResponse.json({ success: false, error: `Faculty ID '${nextEmpId}' is already assigned to another account.` }, { status: 409 });
      }
      updateData.employeeId = nextEmpId;
    }
    if (phone !== undefined) updateData.phone = phone ? String(phone).trim() : null;
    if (department) updateData.department = String(department).trim();
    if (accountStatus === 'ACTIVE' || accountStatus === 'INACTIVE') {
      updateData.accountStatus = accountStatus;
      ws.accountStatus = accountStatus;
      if (accountStatus === 'INACTIVE') {
        updateData.sessionVersion = (faculty.sessionVersion || 1) + 1;
      }
    }
    if (designation) ws.designation = String(designation).trim();
    updateData.workspaceData = JSON.stringify(ws);

    if (email && String(email).trim()) {
      const trimmedEmail = String(email).trim().toLowerCase();
      const normalizedEmail = trimmedEmail.includes('@') ? trimmedEmail : `${trimmedEmail}@bvcgroup.in`;
      if (!isCollegeEmail(normalizedEmail)) {
        return NextResponse.json({ success: false, error: 'College email must end with @bvcgroup.in.' }, { status: 400 });
      }
      const conflict = await db.user.findFirst({ where: { email: normalizedEmail, NOT: { id } } });
      if (conflict) {
        return NextResponse.json({ success: false, error: 'Another account already uses this email.' }, { status: 409 });
      }
      updateData.email = normalizedEmail;
    }

    const updated = await db.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id },
        data: updateData,
        select: {
          id: true,
          fullName: true,
          email: true,
          employeeId: true,
          phone: true,
          department: true,
          accountStatus: true,
          mustChangePassword: true,
        },
      });

      if (Array.isArray(allocations)) {
        await tx.facultyAllocation.deleteMany({ where: { facultyId: id } });
        const seen = new Set();
        for (const item of allocations) {
          if (!item?.sectionId || (!item.labId && !item.subjectName)) continue;
          const sec = await tx.section.findUnique({ where: { id: item.sectionId } });
          if (!sec) throw new Error('Invalid section selected in allocation.');

          let lab = null;
          if (item.labId) {
            lab = await tx.lab.findUnique({ where: { id: item.labId } });
            if (!lab || lab.sectionId !== sec.id) {
              throw new Error(`Lab does not belong to section "${sec.name}".`);
            }
          }

          const subject = await resolveOrCreateSubject(tx, item.subjectName || lab?.name, sec.departmentId);
          const key = `${sec.id}|${subject.id}|${sec.academicYear}`;
          if (seen.has(key)) continue;
          seen.add(key);

          await tx.facultyAllocation.create({
            data: {
              facultyId: id,
              sectionId: sec.id,
              labId: lab ? lab.id : null,
              subjectId: subject.id,
              academicYear: sec.academicYear,
              isActive: true,
            },
          });
        }
      }

      const freshAllocs = await tx.facultyAllocation.findMany({
        where: { facultyId: id, isActive: true },
        include: { section: true, lab: true, subject: true },
      });

      return { ...u, allocations: freshAllocs };
    }, { maxWait: 10000, timeout: 30000 });

    return NextResponse.json({
      success: true,
      faculty: updated,
      message: `Faculty ${updated.fullName} updated successfully.`,
    });
  } catch (error) {
    console.error('Error updating faculty:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(req) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ success: false, error: 'Faculty ID is required.' }, { status: 400 });

    const faculty = await db.user.findUnique({ where: { id } });
    if (!faculty || faculty.role !== 'FACULTY') {
      return NextResponse.json({ success: false, error: 'Faculty member not found.' }, { status: 404 });
    }

    await db.$transaction(async (tx) => {
      await tx.facultyAllocation.deleteMany({ where: { facultyId: id } });
      await tx.task.deleteMany({ where: { facultyId: id } });
      await tx.user.delete({ where: { id } });
    }, { maxWait: 10000, timeout: 30000 });

    await db.auditLog.create({
      data: {
        role: 'HOD',
        action: 'FACULTY_DELETED',
        details: `Deleted faculty account: ${faculty.fullName} (${faculty.employeeId || faculty.email})`,
      },
    }).catch(() => null);

    return NextResponse.json({ success: true, message: `Faculty ${faculty.fullName} removed.` });
  } catch (error) {
    console.error('Error deleting faculty:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
