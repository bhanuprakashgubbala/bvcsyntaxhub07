import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { db } from '@/lib/db';
import { hashPassword, isCollegeEmail } from '@/lib/authCrypto';
import { parseStudentRegisterNumber } from '@/lib/studentParser';
import { 
  resolveOrCreateDepartmentAndSection, 
  generateDynamicSectionName, 
  generateSecureTemporaryPassword,
  formatBranchCode,
  formatAcademicYearRoman,
  formatSectionLetter
} from '@/lib/academicStructure';

export const dynamic = 'force-dynamic';

/**
 * Institutional prohibited predictable default passwords.
 * These must never be assigned silently or in bulk to student/faculty accounts.
 */
function isPredictableDefaultPassword(pwd) {
  if (!pwd || typeof pwd !== 'string') return false;
  const lower = pwd.toLowerCase().trim();
  const predictable = [
    'student123',
    'faculty123',
    'hod123',
    'admin123',
    'password123',
    '123456',
    '12345678',
    'bvcec123',
    'bvcgroup123'
  ];
  return predictable.includes(lower);
}

/**
 * Generates a unique, high-entropy institutional temporary password per account.
 * Format: Bvc#<8 random uppercase hex chars>! (e.g. Bvc#4A8F291D!)
 * Meets complexity rules: Uppercase, Lowercase, Number, Special Character.
 */
function generateSecureTempPassword() {
  const entropy = crypto.randomBytes(4).toString('hex').toUpperCase();
  return `Bvc#${entropy}!`;
}

/**
 * Server-side authorization check for HOD / Admin requests
 */
async function authorizeHodOrAdmin(req, body) {
  const headerId = req.headers.get('x-user-id');
  const headerEmail = req.headers.get('x-user-email');
  const requesterId = headerId || body.requesterId;
  const rawEmail = (headerEmail || body.requesterEmail || '').trim();

  if (!requesterId && !rawEmail) {
    return {
      authorized: false,
      status: 401,
      error: 'Authentication required. Institutional HOD or Administrator credentials must be provided.'
    };
  }

  const rollPartUpper = rawEmail.split('@')[0].toUpperCase();
  const rollPartLower = rawEmail.split('@')[0].toLowerCase();
  const emailCandidates = Array.from(new Set([
    rawEmail,
    rawEmail.toLowerCase(),
    rawEmail.toUpperCase(),
    `${rollPartUpper}@bvcgroup.in`,
    `${rollPartLower}@bvcgroup.in`,
    rollPartUpper,
    rollPartLower
  ])).filter(Boolean);

  let requester = null;
  if (requesterId && rawEmail) {
    requester = await db.user.findFirst({
      where: {
        id: requesterId,
        OR: [
          { email: { in: emailCandidates } },
          { rollNumber: { in: emailCandidates } },
          { employeeId: { in: emailCandidates } }
        ]
      }
    });
    if (!requester) {
      requester = await db.user.findFirst({
        where: { id: requesterId }
      });
    }
  } else if (requesterId) {
    requester = await db.user.findFirst({
      where: { id: requesterId }
    });
  } else {
    requester = await db.user.findFirst({
      where: {
        OR: [
          { email: { in: emailCandidates } },
          { rollNumber: { in: emailCandidates } },
          { employeeId: { in: emailCandidates } }
        ]
      }
    });
  }

  if (!requester) {
    return {
      authorized: false,
      status: 401,
      error: 'Requester account not found in institutional database.'
    };
  }

  if (requester.role !== 'HOD' && requester.role !== 'ADMIN') {
    return {
      authorized: false,
      status: 403,
      error: `Access Denied: Account with role '${requester.role}' is not authorized to perform bulk registration. HOD or Administrator privileges required.`
    };
  }

  return { authorized: true, user: requester };
}

/**
 * Validation engine for a single student row
 * Supports 4-column format: S.No, Student Name, Register Number, Password
 * (Also backward-compatible with 7-column detailed templates)
 */
function validateStudentRow(row, rowIndex, seenRolls, seenEmails) {
  const errors = [];

  const rawName = (row.studentName || row['Student Name'] || row.fullName || row['Full Name'] || row.name || row['Name'] || '').trim();
  const rawRoll = (row.registerNumber || row['Register Number'] || row.rollNumber || row['Roll Number'] || row.roll || row['Roll'] || row.regNo || '').trim().toUpperCase();
  const rawEmail = (row.collegeEmail || row['College Email'] || row.email || row['Email'] || '').trim().toLowerCase();
  const rawPhone = (row.phoneNumber || row['Phone Number'] || row.phone || row['Phone'] || row.mobile || '').trim().replace(/[\s-+()]/g, '');
  const rawBranch = (row.branch || row['Branch'] || 'CSE').trim();
  const rawYear = (row.studyingYear || row['Studying Year'] || row.academicYear || row['Academic Year'] || row.year || row['Year'] || 'First Year').trim();
  const rawSection = (row.section || row['Section'] || row.sec || 'A').trim();
  const dynamicSectionName = generateDynamicSectionName(rawYear, rawBranch, rawSection);
  const rawPassword = (row.password || row['Password'] || row.defaultPassword || row['Default Password'] || row.pwd || '').trim();

  // 1. Name Check
  if (!rawName || rawName.length < 2) {
    errors.push('Student name is required (minimum 2 characters).');
  }

  // 2. Register Number Check
  if (!rawRoll) {
    errors.push('Register Number is required.');
  } else if (!/^[A-Z0-9]{5,15}$/i.test(rawRoll)) {
    errors.push(`Invalid Register Number format '${rawRoll}'. Must be valid alphanumeric characters (e.g. 25221A0501).`);
  }

  // 3. College Email Check (Auto-derived if omitted in 4-column template)
  const effectiveEmail = rawEmail || (rawRoll ? `${rawRoll.toLowerCase()}@bvcgroup.in` : '');
  if (!effectiveEmail) {
    errors.push('College Email could not be resolved.');
  } else if (!isCollegeEmail(effectiveEmail)) {
    errors.push(`Invalid college email domain '${effectiveEmail}'. Must end with @bvcgroup.in.`);
  }

  // 4. Phone Number Check (optional for students in 4-column upload)
  if (rawPhone && !/^\d{10}$/.test(rawPhone)) {
    errors.push(`Phone number '${rawPhone}' must be exactly 10 digits.`);
  }

  // 5. Password Assignment
  // Accept whatever password the HOD provided in the upload file.
  // If blank, generate a secure temporary password.
  const assignedPassword = rawPassword || generateSecureTempPassword();
  if (rawPassword && rawPassword.length < 4) {
    errors.push('Password must be at least 4 characters long.');
  }

  // 6. In-File Duplicate Checks
  if (rawRoll) {
    if (seenRolls.has(rawRoll)) {
      errors.push(`Duplicate Register Number '${rawRoll}' detected within the uploaded file.`);
    } else {
      seenRolls.add(rawRoll);
    }
  }

  if (effectiveEmail) {
    if (seenEmails.has(effectiveEmail)) {
      errors.push(`Duplicate College Email '${effectiveEmail}' detected within the uploaded file.`);
    } else {
      seenEmails.add(effectiveEmail);
    }
  }

  return {
    rowIndex: rowIndex + 1,
    studentName: rawName,
    registerNumber: rawRoll,
    collegeEmail: effectiveEmail,
    phoneNumber: rawPhone,
    branch: rawBranch,
    studyingYear: rawYear,
    section: rawSection,
    dynamicSectionName,
    password: assignedPassword,
    hasCustomPassword: Boolean(rawPassword),
    isValid: errors.length === 0,
    errors
  };
}

/**
 * Validation engine for a single faculty row
 * Supports 4-column format: S.No, Faculty Name, Phone Number, Password
 * (Phone Number is the primary login identifier for faculty)
 */
function validateFacultyRow(row, rowIndex, seenPhones, seenEmails) {
  const errors = [];

  const rawName = (row.facultyName || row['Faculty Name'] || row.fullName || row['Full Name'] || row.name || row['Name'] || '').trim();
  const rawPhone = (row.phoneNumber || row['Phone Number'] || row.phone || row['Phone'] || row.mobile || row['Mobile'] || '').trim().replace(/[\s-+()]/g, '');
  const rawEmpId = (row.employeeId || row['Employee ID'] || row.empId || row['Emp ID'] || '').trim().toUpperCase();
  const rawEmail = (row.collegeEmail || row['College Email'] || row.email || row['Email'] || '').trim().toLowerCase();
  const rawDept = (row.department || row['Department'] || 'Computer Science and Engineering').trim();
  const rawDesignation = (row.designation || row['Designation'] || 'Assistant Professor').trim();
  const rawPassword = (row.password || row['Password'] || row.defaultPassword || row['Default Password'] || row.pwd || '').trim();

  // 1. Name Check
  if (!rawName || rawName.length < 2) {
    errors.push('Faculty name is required (minimum 2 characters).');
  }

  // 2. Phone Number Check (Primary identifier for Faculty)
  if (!rawPhone) {
    errors.push('Phone Number is required for faculty registration.');
  } else if (!/^\d{10}$/.test(rawPhone)) {
    errors.push(`Phone number '${rawPhone}' must be exactly 10 digits.`);
  }

  // 3. Employee ID (Auto-derived from phone if omitted)
  const effectiveEmpId = rawEmpId || (rawPhone ? `FAC-${rawPhone.slice(-4)}` : '');

  // 4. College Email (Auto-derived from phone or name if omitted)
  const safeNameSlug = rawName ? rawName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12) : 'faculty';
  const effectiveEmail = rawEmail || (rawPhone ? `${rawPhone}@bvcgroup.in` : `${safeNameSlug}@bvcgroup.in`);
  if (!effectiveEmail || !isCollegeEmail(effectiveEmail)) {
    errors.push(`Invalid college email domain '${effectiveEmail}'. Must end with @bvcgroup.in.`);
  }

  // 5. Password Assignment
  // Accept whatever password the HOD provided in the upload file.
  // If blank, generate a secure temporary password.
  const assignedPassword = rawPassword || generateSecureTempPassword();
  if (rawPassword && rawPassword.length < 4) {
    errors.push('Password must be at least 4 characters long.');
  }

  // 6. In-File Duplicate Checks
  if (rawPhone) {
    if (seenPhones.has(rawPhone)) {
      errors.push(`Duplicate Phone Number '${rawPhone}' detected within the uploaded file.`);
    } else {
      seenPhones.add(rawPhone);
    }
  }

  if (effectiveEmail) {
    if (seenEmails.has(effectiveEmail)) {
      errors.push(`Duplicate College Email '${effectiveEmail}' detected within the uploaded file.`);
    } else {
      seenEmails.add(effectiveEmail);
    }
  }

  return {
    rowIndex: rowIndex + 1,
    facultyName: rawName,
    phoneNumber: rawPhone,
    employeeId: effectiveEmpId,
    collegeEmail: effectiveEmail,
    department: rawDept,
    designation: rawDesignation,
    password: assignedPassword,
    hasCustomPassword: Boolean(rawPassword),
    isValid: errors.length === 0,
    errors
  };
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => ({}));
    const { action = 'VALIDATE', type = 'STUDENT', records = [] } = body;

    // 1. Strict Server-Side Authorization
    const authResult = await authorizeHodOrAdmin(req, body);
    if (!authResult.authorized) {
      return NextResponse.json(
        { success: false, error: authResult.error },
        { status: authResult.status }
      );
    }

    const hodUser = authResult.user;

    if (!Array.isArray(records) || records.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Please provide a non-empty array of records.' },
        { status: 400 }
      );
    }

    const isStudent = type.toUpperCase() === 'STUDENT';
    const seenIdentifiers = new Set();
    const seenEmails = new Set();

    // 2. Validate Every Row in the Batch
    const validatedRows = records.map((row, idx) => {
      return isStudent
        ? validateStudentRow(row, idx, seenIdentifiers, seenEmails)
        : validateFacultyRow(row, idx, seenIdentifiers, seenEmails);
    });

    // 3. Database Duplicate Detection
    // Collect all candidate roll numbers, employee IDs, and emails
    const allEmails = validatedRows.map(r => r.collegeEmail).filter(Boolean);
    const allEmailCandidates = Array.from(new Set(
      allEmails.flatMap(e => {
        const roll = e.split('@')[0];
        return [
          e,
          e.toLowerCase(),
          e.toUpperCase(),
          `${roll.toUpperCase()}@bvcgroup.in`,
          `${roll.toLowerCase()}@bvcgroup.in`
        ];
      })
    ));

    const allIdentifiers = validatedRows
      .map(r => (isStudent ? r.registerNumber : r.employeeId))
      .filter(Boolean);
    const allIdCandidates = Array.from(new Set(
      allIdentifiers.flatMap(id => [id, id.toLowerCase(), id.toUpperCase()])
    ));

    const allPhones = validatedRows.map(r => r.phoneNumber).filter(Boolean);
    const existingUsers = await db.user.findMany({
      where: {
        OR: [
          { email: { in: allEmailCandidates } },
          ...(allPhones.length ? [{ phone: { in: allPhones } }] : []),
          ...(isStudent
            ? [
                { rollNumber: { in: allIdCandidates } },
                { studentId: { in: allIdCandidates } }
              ]
            : [{ employeeId: { in: allIdCandidates } }])
        ]
      },
      select: { email: true, rollNumber: true, studentId: true, employeeId: true, phone: true }
    });

    const dbEmailSet = new Set(existingUsers.map(u => u.email.toLowerCase()));
    const dbRollSet = new Set(
      existingUsers.map(u => (u.rollNumber || u.studentId || '').toUpperCase()).filter(Boolean)
    );
    const dbEmpSet = new Set(
      existingUsers.map(u => (u.employeeId || '').toUpperCase()).filter(Boolean)
    );
    const dbPhoneSet = new Set(
      existingUsers.map(u => (u.phone || '').replace(/\D/g, '')).filter(Boolean)
    );

    // Append database collision errors
    for (const row of validatedRows) {
      if (isStudent) {
        if (row.registerNumber && dbRollSet.has(row.registerNumber)) {
          row.errors.push(`Register Number '${row.registerNumber}' is already registered in the database.`);
          row.isValid = false;
        }
      } else {
        if (row.employeeId && dbEmpSet.has(row.employeeId)) {
          row.errors.push(`Employee ID '${row.employeeId}' is already registered in the database.`);
          row.isValid = false;
        }
        if (row.phoneNumber && dbPhoneSet.has(row.phoneNumber.replace(/\D/g, ''))) {
          row.errors.push(`Phone Number '${row.phoneNumber}' is already registered in the database.`);
          row.isValid = false;
        }
      }

      if (row.collegeEmail && dbEmailSet.has(row.collegeEmail.toLowerCase())) {
        row.errors.push(`Email '${row.collegeEmail}' is already registered in the database.`);
        row.isValid = false;
      }
    }

    const validRows = validatedRows.filter(r => r.isValid);
    const invalidRows = validatedRows.filter(r => !r.isValid);

    // 4. ACTION A: Preview / Validation Only
    if (action.toUpperCase() === 'VALIDATE') {
      return NextResponse.json({
        success: true,
        summary: {
          total: validatedRows.length,
          validCount: validRows.length,
          invalidCount: invalidRows.length,
          hasErrors: invalidRows.length > 0
        },
        records: validatedRows.map(r => ({
          rowIndex: r.rowIndex,
          name: isStudent ? r.studentName : r.facultyName,
          identifier: isStudent ? r.registerNumber : (r.phoneNumber || r.employeeId),
          email: r.collegeEmail,
          phone: r.phoneNumber,
          password: r.password,
          branchOrDept: isStudent ? r.branch : r.department,
          yearOrDesignation: isStudent ? r.studyingYear : r.designation,
          displayedSection: isStudent ? r.dynamicSectionName : (r.department || 'N/A'),
          isValid: r.isValid,
          errors: r.errors
        }))
      });
    }

    // 5. ACTION B: Import Execution
    if (action.toUpperCase() === 'IMPORT') {
      if (validRows.length === 0) {
        return NextResponse.json(
          {
            success: false,
            error: 'No valid records to import. Please correct row-level validation errors.',
            summary: {
              total: validatedRows.length,
              validCount: 0,
              invalidCount: invalidRows.length
            },
            failedRecords: invalidRows.map(r => ({
              rowIndex: r.rowIndex,
              name: isStudent ? r.studentName : r.facultyName,
              identifier: isStudent ? r.registerNumber : (r.phoneNumber || r.employeeId),
              email: r.collegeEmail,
              phone: r.phoneNumber,
              errors: r.errors.join('; ')
            }))
          },
          { status: 400 }
        );
      }

      const created = [];
      const failed = [];

      for (const row of validRows) {
        try {
          // Passwords MUST be hashed with bcrypt (12 rounds)
          // Accept the password provided in the upload file, or use auto-generated secure temp password
          const rawPwd = row.password || generateSecureTemporaryPassword();
          const hashedPassword = await hashPassword(rawPwd);

          // Workspace JSON with mustChangePassword flag, password status, and security metadata
          const workspaceData = JSON.stringify({
            mustChangePassword: true,
            passwordStatus: 'INITIAL_PENDING',
            accountStatus: 'ACTIVE',
            tempPasswordAssigned: !row.hasCustomPassword,
            initialPassword: rawPwd,
            importedAt: new Date().toISOString(),
            importedBy: hodUser.email,
            fileSystem: [
              {
                id: 'folder-main',
                name: `${isStudent ? row.studentName : row.facultyName} Workspace`,
                type: 'folder',
                isOpen: true,
                children: [
                  {
                    id: 'file-sample',
                    name: isStudent ? 'solution.py' : 'lab_template.py',
                    type: 'file',
                    language: 'python',
                    code: isStudent
                      ? `# BVCEC Student Workspace: ${row.studentName} (${row.registerNumber})\nprint("BVC Syntax Hub Ready.")\n`
                      : `# BVCEC Faculty Workspace: ${row.facultyName}\nprint("Faculty Space Ready.")\n`,
                    lastOutput: '',
                    lastStdin: ''
                  }
                ]
              }
            ],
            activeFileId: 'file-sample'
          });

          if (isStudent) {
            // Dynamic section resolution / creation
            const resolved = await resolveOrCreateDepartmentAndSection(db, {
              branch: row.branch,
              academicYear: row.studyingYear,
              section: row.section
            });

            const newUser = await db.user.create({
              data: {
                fullName: row.studentName,
                email: row.collegeEmail.toLowerCase(),
                password: hashedPassword,
                role: 'STUDENT',
                rollNumber: row.registerNumber,
                studentId: row.registerNumber,
                phone: row.phoneNumber || null,
                department: `${formatBranchCode(row.branch)} Department`,
                batchYear: row.studyingYear || '2025-2026',
                sectionId: resolved.section.id,
                college: 'BVCEC',
                organization: 'Bonam Venkatachalam Engineering College',
                totalPoints: 0,
                workspaceData
              }
            });

            created.push({
              id: newUser.id,
              name: newUser.fullName,
              identifier: newUser.rollNumber,
              password: rawPwd,
              email: newUser.email,
              role: newUser.role
            });
          } else {
            const newUser = await db.user.create({
              data: {
                fullName: row.facultyName,
                email: row.collegeEmail.toLowerCase(),
                password: hashedPassword,
                role: 'FACULTY',
                employeeId: row.employeeId,
                phone: row.phoneNumber || null,
                department: row.department || 'Computer Science and Engineering',
                college: 'BVCEC',
                organization: 'Bonam Venkatachalam Engineering College',
                totalPoints: 0,
                workspaceData
              }
            });

            created.push({
              id: newUser.id,
              name: newUser.fullName,
              identifier: newUser.phone || newUser.employeeId,
              password: rawPwd,
              email: newUser.email,
              role: newUser.role
            });
          }
        } catch (insertErr) {
          failed.push({
            rowIndex: row.rowIndex,
            name: isStudent ? row.studentName : row.facultyName,
            identifier: isStudent ? row.registerNumber : (row.phoneNumber || row.employeeId),
            email: row.collegeEmail,
            phone: row.phoneNumber,
            errors: insertErr.message
          });
        }
      }

      // Append pre-validation failed rows
      for (const inv of invalidRows) {
        failed.push({
          rowIndex: inv.rowIndex,
          name: isStudent ? inv.studentName : inv.facultyName,
          identifier: isStudent ? inv.registerNumber : (inv.phoneNumber || inv.employeeId),
          email: inv.collegeEmail,
          phone: inv.phoneNumber,
          errors: inv.errors.join('; ')
        });
      }

      // Record Audit Log for Institutional Tracing before returning
      if (created.length > 0) {
        try {
          await db.auditLog.create({
            data: {
              userId: hodUser.id,
              role: hodUser.role,
              action: `BULK_${type.toUpperCase()}_IMPORT`,
              details: `HOD (${hodUser.email}) imported ${created.length} ${type} accounts. ${failed.length} records skipped/failed.`
            }
          });
        } catch (e) {
          console.warn('Audit log recording error:', e);
        }
      }

      return NextResponse.json({
        success: true,
        message: `Successfully registered ${created.length} new ${type.toLowerCase()} accounts!`,
        importedCount: created.length,
        failedCount: failed.length,
        createdAccounts: created,
        created,
        failedRecords: failed
      });
    }

    return NextResponse.json(
      { success: false, error: `Invalid action '${action}'. Expected 'VALIDATE' or 'IMPORT'.` },
      { status: 400 }
    );

  } catch (error) {
    console.error('[BULK ACCOUNT API ERROR]:', error);
    return NextResponse.json(
      { success: false, error: 'Internal server error processing bulk accounts.' },
      { status: 500 }
    );
  }
}
