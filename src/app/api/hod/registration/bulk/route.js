import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { db } from '@/lib/db';
import { isCollegeEmail } from '@/lib/authCrypto';
import {
  STANDARD_DEPARTMENTS,
  formatBranchCode,
  formatAcademicYearRoman,
  formatSectionLetter,
  generateDynamicSectionName,
} from '@/lib/academicStructure';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const BCRYPT_BULK_ROUNDS = 10;

function isTenDigitPin(pwd) {
  return /^\d{10}$/.test(String(pwd || '').trim());
}

function getField(row, candidates) {
  const keys = Object.keys(row || {});
  for (const c of candidates) {
    const target = c.toLowerCase().replace(/[^a-z0-9]/g, '');
    const match = keys.find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === target);
    if (match !== undefined && row[match] !== null && row[match] !== undefined) {
      return String(row[match]).trim();
    }
  }
  return '';
}

function buildLabCode(deptCode, sectionName, labName, index = 0) {
  const cleanName = String(labName || 'LAB').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6) || 'LAB';
  const secClean = String(sectionName || 'SEC').toUpperCase().replace(/[^A-Z0-9]/g, '');
  return `${deptCode}-${secClean}-${cleanName}-${index + 1}`.slice(0, 32);
}

async function resolveDepartment(tx, input) {
  const code = formatBranchCode(input || 'CSE');
  let dept = await tx.department.findUnique({ where: { code } });
  if (!dept) {
    const matched = STANDARD_DEPARTMENTS.find(d => d.code === code);
    dept = await tx.department.create({
      data: {
        code,
        name: matched ? matched.name : `${code} Department`,
        college: 'Bonam Venkatachalam Engineering College, Odalaravu',
      },
    });
  }
  return dept;
}

async function resolveOrCreateSubject(tx, name, departmentId) {
  const cleanName = String(name || '').trim();
  const allSubjects = await tx.subject.findMany();
  let sub = allSubjects.find(s => s.name.toLowerCase() === cleanName.toLowerCase()) || null;
  if (!sub) {
    const slug = cleanName.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'SUB';
    const taken = await tx.subject.findUnique({ where: { code: slug } });
    const code = taken ? `${slug}-${crypto.randomInt(100, 999)}` : slug;
    sub = await tx.subject.create({
      data: { code, name: cleanName, departmentId: departmentId || null },
    });
  }
  return sub;
}

function generateTenDigitTempPin() {
  let out = '';
  for (let i = 0; i < 10; i++) out += crypto.randomInt(0, 10).toString();
  return out;
}

function normalizeSectionKey(val) {
  return String(val || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}

async function handleClassBulk(rows) {
  const results = [];
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;
    try {
      const deptInput = getField(row, ['Department', 'Dept', 'Branch']) || 'CSE';
      const academicYear = getField(row, ['Academic Year', 'AcademicYear', 'Year Range']) || '2025-2026';
      const yearOfStudy = formatAcademicYearRoman(getField(row, ['Year of Study', 'YearOfStudy', 'Year']) || 'II');
      const semester = getField(row, ['Semester', 'Sem']) || 'IV Semester (2-2)';
      const sectionRaw = getField(row, ['Section', 'Section Name', 'SectionName']);
      const capRaw = getField(row, ['Capacity', 'Student Capacity', 'Max Students']) || '60';
      const labsRaw = getField(row, ['Labs', 'Associated Labs', 'Lab Names', 'Lab']);

      if (!sectionRaw) {
        results.push({ row: rowNum, key: `Row ${rowNum}`, ok: false, status: 'INVALID', message: 'Section is required (e.g. A, B, C).' });
        continue;
      }
      const labNames = labsRaw.split(/[,;|]/).map(s => s.trim()).filter(Boolean);
      const uniqueLabs = Array.from(new Map(labNames.map(n => [n.toLowerCase(), n])).values());
      if (uniqueLabs.length === 0) {
        results.push({ row: rowNum, key: sectionRaw, ok: false, status: 'INVALID', message: 'At least one lab is required (comma-separated).' });
        continue;
      }

      const capacity = Math.max(1, Math.min(500, parseInt(capRaw, 10) || 60));
      const deptCode = formatBranchCode(deptInput);
      const secLetter = formatSectionLetter(sectionRaw);
      const dynamicName = generateDynamicSectionName(yearOfStudy, deptCode, secLetter);

      const existing = await db.section.findFirst({
        where: { name: dynamicName, academicYear, semester },
      });
      if (existing) {
        results.push({ row: rowNum, key: dynamicName, ok: false, status: 'DUPLICATE', message: `Section "${dynamicName}" (${academicYear}, ${semester}) already exists.` });
        continue;
      }

      await db.$transaction(async (tx) => {
        const dept = await resolveDepartment(tx, deptCode);
        const createdSection = await tx.section.create({
          data: {
            name: dynamicName,
            departmentId: dept.id,
            academicYear,
            yearOfStudy,
            semester,
            capacity,
            isActive: true,
          },
        });
        for (let idx = 0; idx < uniqueLabs.length; idx++) {
          const lName = uniqueLabs[idx];
          await tx.lab.create({
            data: {
              name: lName,
              code: buildLabCode(dept.code, dynamicName, lName, idx),
              sectionId: createdSection.id,
              isActive: true,
            },
          });
          await resolveOrCreateSubject(tx, lName, dept.id).catch(() => null);
        }
      }, { maxWait: 10000, timeout: 30000 });

      results.push({ row: rowNum, key: dynamicName, ok: true, status: 'OK', message: `Registered ${dynamicName} with ${uniqueLabs.length} lab(s).` });
    } catch (err) {
      results.push({ row: rowNum, key: getField(row, ['Section', 'Section Name']) || `Row ${rowNum}`, ok: false, status: 'FAILED', message: err.message });
    }
  }
  return results;
}

async function handleFacultyBulk(rows) {
  const results = [];
  const activeSections = await db.section.findMany({
    where: { isActive: true },
    include: { labs: true },
  });
  const sectionByName = new Map(activeSections.map(s => [s.name.toUpperCase(), s]));

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = i + 2;
    try {
      const empId = getField(row, ['Faculty ID', 'FacultyID', 'Employee ID', 'EmployeeId']).toUpperCase();
      const fullName = getField(row, ['Faculty Full Name', 'Full Name', 'Name', 'Faculty Name']);
      const password = getField(row, ['Password', 'Initial Password', 'PIN']);
      const department = getField(row, ['Department', 'Dept', 'Branch']) || 'CSE';
      const emailInput = getField(row, ['Email', 'Official Email']);
      const sectionInput = getField(row, ['Section', 'Section Name', 'Class']);
      const labInput = getField(row, ['Lab', 'Lab Name', 'Assigned Lab']);
      const subjectInput = getField(row, ['Subject', 'Subject Name', 'Assigned Subject']) || labInput;

      if (!empId || !fullName) {
        results.push({ row: rowNum, key: empId || `Row ${rowNum}`, ok: false, status: 'INVALID', message: 'Faculty ID and Faculty Full Name are required.' });
        continue;
      }
      if (!sectionInput || !labInput) {
        results.push({ row: rowNum, key: empId, ok: false, status: 'INVALID', message: 'Section and Lab are required.' });
        continue;
      }

      const secMatch = sectionByName.get(sectionInput.toUpperCase());
      if (!secMatch) {
        results.push({ row: rowNum, key: empId, ok: false, status: 'INVALID', message: `Active section "${sectionInput}" not found. Register the class first.` });
        continue;
      }

      const labMatch = secMatch.labs.find(l => l.name.toLowerCase() === labInput.toLowerCase());
      if (!labMatch) {
        results.push({ row: rowNum, key: empId, ok: false, status: 'INVALID', message: `Lab "${labInput}" not found in section "${secMatch.name}".` });
        continue;
      }

      let faculty = await db.user.findFirst({ where: { employeeId: empId, role: 'FACULTY' } });
      let createdNewFaculty = false;

      if (!faculty) {
        if (!isTenDigitPin(password)) {
          results.push({ row: rowNum, key: empId, ok: false, status: 'INVALID', message: 'Password must be exactly 10 numeric digits for new faculty.' });
          continue;
        }
        const safeSlug = empId.toLowerCase().replace(/[^a-z0-9._-]/g, '');
        const email = (emailInput || `${safeSlug}@bvcgroup.in`).toLowerCase();
        if (!isCollegeEmail(email)) {
          results.push({ row: rowNum, key: empId, ok: false, status: 'INVALID', message: `Invalid email "${email}". Must end with @bvcgroup.in.` });
          continue;
        }
        const dupEmail = await db.user.findUnique({ where: { email } });
        if (dupEmail) {
          results.push({ row: rowNum, key: empId, ok: false, status: 'DUPLICATE', message: `Email "${email}" is already used by another account.` });
          continue;
        }

        const hashedPassword = await bcrypt.hash(password, BCRYPT_BULK_ROUNDS);
        faculty = await db.user.create({
          data: {
            fullName,
            email,
            password: hashedPassword,
            role: 'FACULTY',
            employeeId: empId,
            department: `${formatBranchCode(department)} Department`,
            college: 'BVCEC',
            organization: 'Bonam Venkatachalam Engineering College',
            accountStatus: 'ACTIVE',
            mustChangePassword: true,
            sessionVersion: 1,
            workspaceData: JSON.stringify({
              mustChangePassword: true,
              passwordStatus: 'INITIAL_PENDING',
              accountStatus: 'ACTIVE',
              designation: 'Assistant Professor',
              createdAt: new Date().toISOString(),
            }),
          },
        });
        createdNewFaculty = true;
      }

      await db.$transaction(async (tx) => {
        const subject = await resolveOrCreateSubject(tx, subjectInput, secMatch.departmentId);
        const dupAlloc = await tx.facultyAllocation.findFirst({
          where: {
            facultyId: faculty.id,
            sectionId: secMatch.id,
            subjectId: subject.id,
            academicYear: secMatch.academicYear,
          },
        });
        if (!dupAlloc) {
          await tx.facultyAllocation.create({
            data: {
              facultyId: faculty.id,
              sectionId: secMatch.id,
              labId: labMatch.id,
              subjectId: subject.id,
              academicYear: secMatch.academicYear,
              isActive: true,
            },
          });
        }
      }, { maxWait: 10000, timeout: 30000 });

      results.push({
        row: rowNum,
        key: empId,
        ok: true,
        status: 'OK',
        message: `${createdNewFaculty ? 'Registered faculty & allocated' : 'Added allocation to'} ${secMatch.name} → ${labMatch.name}.`,
      });
    } catch (err) {
      results.push({
        row: rowNum,
        key: getField(row, ['Faculty ID', 'Employee ID']) || `Row ${rowNum}`,
        ok: false,
        status: 'FAILED',
        message: err.message,
      });
    }
  }
  return results;
}

function parseSectionDescriptor(rawSec, deptInput, studyYearInput, yearInput, semInput) {
  const clean = String(rawSec || '').trim();
  const dashMatch = clean.match(/^(I|II|III|IV|[1-4])\s*[-_ ]\s*([A-Z&]+)\s*[-_ ]\s*([A-Z0-9]+)$/i);
  const yearToken = dashMatch ? dashMatch[1] : (studyYearInput || '');
  const branchToken = dashMatch ? dashMatch[2] : (deptInput || 'CSE');
  const secLetter = formatSectionLetter(dashMatch ? dashMatch[3] : clean);
  const yearOfStudy = formatAcademicYearRoman(yearToken || 'I');
  const deptCode = formatBranchCode(branchToken || 'CSE');
  const name = dashMatch
    ? generateDynamicSectionName(yearOfStudy, deptCode, secLetter)
    : generateDynamicSectionName(yearOfStudy, deptCode, secLetter);

  const defaultSemByYear = {
    I: 'I Semester (1-1)',
    II: 'IV Semester (2-2)',
    III: 'VI Semester (3-2)',
    IV: 'VIII Semester (4-2)',
  };
  const academicYear = (yearInput && /^\d{4}-\d{4}$/.test(String(yearInput).trim()))
    ? String(yearInput).trim()
    : '2026-2027';
  const semester = String(semInput || '').trim() || defaultSemByYear[yearOfStudy] || 'I Semester (1-1)';

  return { name, deptCode, yearOfStudy, academicYear, semester };
}

async function handleStudentBulk(rows, rowOffset = 0, options = {}) {
  const { defaultSectionId = '', defaultPassword = '' } = options || {};

  // 1. Pre-fetch active sections & existing user emails/rolls in 2 fast batch queries
  const [activeSections, existingUsers] = await Promise.all([
    db.section.findMany({
      include: { department: true },
    }),
    db.user.findMany({
      select: { email: true, rollNumber: true, studentId: true },
    }),
  ]);

  const existingEmails = new Set(existingUsers.map(u => (u.email || '').toLowerCase()).filter(Boolean));
  const existingRolls = new Set();
  for (const u of existingUsers) {
    if (u.rollNumber) existingRolls.add(u.rollNumber.toUpperCase());
    if (u.studentId) existingRolls.add(u.studentId.toUpperCase());
  }

  const defaultSection = defaultSectionId
    ? activeSections.find(s => s.id === defaultSectionId) || null
    : (activeSections.length === 1 ? activeSections[0] : null);

  const findOrCreateSection = async (sectionInput, semInput, deptInput, studyYearInput, yearInput) => {
    const rawSec = String(sectionInput || '').trim();
    if (!rawSec) return { section: defaultSection, autoCreated: false };

    const target = rawSec.toUpperCase();
    const normTarget = normalizeSectionKey(rawSec);
    const semTarget = String(semInput || '').trim().toLowerCase();

    // 1. Exact name + optional semester
    let match = activeSections.find(s =>
      s.name.toUpperCase() === target && (!semTarget || s.semester.toLowerCase() === semTarget)
    );
    if (match) return { section: match, autoCreated: false };

    // 2. Normalized name (handles "II CSE A", "ii-cse-a", "IICSEA")
    match = activeSections.find(s =>
      normalizeSectionKey(s.name) === normTarget && (!semTarget || s.semester.toLowerCase() === semTarget)
    ) || activeSections.find(s => normalizeSectionKey(s.name) === normTarget);
    if (match) return { section: match, autoCreated: false };

    // 3. Single letter section (e.g. "A") combined with dept/year
    if (/^[A-Z]$/i.test(rawSec)) {
      const deptCode = deptInput ? formatBranchCode(deptInput) : '';
      const roman = studyYearInput ? formatAcademicYearRoman(studyYearInput) : '';
      const built = roman && deptCode ? generateDynamicSectionName(roman, deptCode, rawSec.toUpperCase()) : '';
      if (built) {
        match = activeSections.find(s => normalizeSectionKey(s.name) === normalizeSectionKey(built));
        if (match) return { section: match, autoCreated: false };
      }
      match = activeSections.find(s => s.name.toUpperCase().endsWith(`-${target}`));
      if (match) return { section: match, autoCreated: false };
    }

    // 4. If user explicitly picked a Default Section override, honor it
    if (defaultSectionId && defaultSection) {
      return { section: defaultSection, autoCreated: false };
    }

    // 5. Auto-create missing section (e.g. "I-CSE-B") cleanly and cache it for the rest of the batch!
    const desc = parseSectionDescriptor(rawSec, deptInput, studyYearInput, yearInput, semInput);
    const created = await db.$transaction(async (tx) => {
      const existing = await tx.section.findFirst({
        where: { name: desc.name, academicYear: desc.academicYear, semester: desc.semester },
        include: { department: true },
      });
      if (existing) {
        if (!existing.isActive) {
          return tx.section.update({
            where: { id: existing.id },
            data: { isActive: true },
            include: { department: true },
          });
        }
        return existing;
      }
      const dept = await resolveDepartment(tx, desc.deptCode);
      return tx.section.create({
        data: {
          name: desc.name,
          departmentId: dept.id,
          academicYear: desc.academicYear,
          yearOfStudy: desc.yearOfStudy,
          semester: desc.semester,
          capacity: 60,
          isActive: true,
        },
        include: { department: true },
      });
    }, { maxWait: 10000, timeout: 30000 });

    if (created && !activeSections.some(s => s.id === created.id)) {
      activeSections.push(created);
    }
    return { section: created, autoCreated: true };
  };

  // 2. Validate every row in memory first (zero extra DB round-trips per row!)
  const results = [];
  const toInsert = [];
  const batchEmails = new Set();
  const batchRolls = new Set();
  const cleanDefaultPwd = String(defaultPassword || '').trim();

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const rowNum = rowOffset + i + 2;
    const roll = getField(row, [
      'Register Number', 'Reg No', 'Reg. No', 'RegNo', 'Redg No',
      'Roll Number', 'Roll No', 'RollNo', 'Roll',
      'Student ID', 'StudentID', 'Hall Ticket', 'HallTicket', 'HT No', 'HTNo', 'PIN No',
    ]).replace(/\s+/g, '').toUpperCase();
    const fullName = getField(row, [
      'Student Full Name', 'Full Name', 'Student Name',
      'Name of the Student', 'Name', 'Candidate Name', 'Student',
    ]).replace(/\s+/g, ' ');
    const rowPassword = getField(row, [
      'Password', 'Initial Password', 'Login Password', 'Default Password', 'Pass', 'Pwd', 'PIN',
    ]);
    const emailInput = getField(row, ['Email', 'College Email', 'Official Email', 'Mail', 'Email ID']);
    const deptInput = getField(row, ['Department', 'Dept', 'Branch', 'Program']);
    const yearInput = getField(row, ['Academic Year', 'AcademicYear', 'Batch', 'Batch Year', 'Year Range']);
    const studyYearInput = getField(row, ['Year of Study', 'YearOfStudy', 'Studying Year', 'Year']);
    const semInput = getField(row, ['Semester', 'Sem']);
    const sectionInput = getField(row, ['Section', 'Section Name', 'SectionName', 'Sec', 'Class']);

    if (!roll && !fullName) {
      // Silently skip blank/footer rows
      continue;
    }
    if (!roll || !fullName) {
      results.push({ row: rowNum, key: roll || `Row ${rowNum}`, ok: false, status: 'INVALID', message: 'Register Number and Student Full Name are required.' });
      continue;
    }
    if (!/^[A-Z0-9._-]{5,20}$/.test(roll)) {
      results.push({ row: rowNum, key: roll, ok: false, status: 'INVALID', message: `Invalid register number "${roll}".` });
      continue;
    }

    const effectivePassword = rowPassword || cleanDefaultPwd || generateTenDigitTempPin();
    const passwordAutoGenerated = !rowPassword && !cleanDefaultPwd;
    if (effectivePassword.length < 6) {
      results.push({ row: rowNum, key: roll, ok: false, status: 'INVALID', message: 'Password must be at least 6 characters (or leave blank to auto-generate).' });
      continue;
    }

    const { section: secMatch, autoCreated } = await findOrCreateSection(sectionInput, semInput, deptInput, studyYearInput, yearInput);
    if (!secMatch) {
      results.push({
        row: rowNum,
        key: roll,
        ok: false,
        status: 'INVALID',
        message: sectionInput
          ? `Active section "${sectionInput}" could not be resolved. Select a Default Section or register the class first.`
          : 'No section specified. Select a Default Section above before importing.',
      });
      continue;
    }

    const email = (emailInput || `${roll.toLowerCase()}@bvcgroup.in`).toLowerCase();
    if (!isCollegeEmail(email)) {
      results.push({ row: rowNum, key: roll, ok: false, status: 'INVALID', message: `Invalid email "${email}". Must end with @bvcgroup.in.` });
      continue;
    }

    if (existingRolls.has(roll) || batchRolls.has(roll)) {
      results.push({ row: rowNum, key: roll, ok: false, status: 'DUPLICATE', message: `Register number "${roll}" is already registered.` });
      continue;
    }
    if (existingEmails.has(email) || batchEmails.has(email)) {
      results.push({ row: rowNum, key: roll, ok: false, status: 'DUPLICATE', message: `Email "${email}" is already registered.` });
      continue;
    }

    batchRolls.add(roll);
    batchEmails.add(email);

    const deptCode = secMatch.department?.code || formatBranchCode(deptInput || 'CSE');
    toInsert.push({
      rowNum,
      roll,
      fullName,
      email,
      password: effectivePassword,
      passwordAutoGenerated,
      sectionId: secMatch.id,
      sectionName: secMatch.name,
      department: `${deptCode} Department`,
      batchYear: yearInput || secMatch.academicYear,
    });
  }

  // 3. Hash passwords asynchronously in small parallel chunks & bulk insert (SQLite-safe: no skipDuplicates)
  const HASH_CHUNK = 10;
  for (let start = 0; start < toInsert.length; start += HASH_CHUNK) {
    const chunk = toInsert.slice(start, start + HASH_CHUNK);
    const prepared = await Promise.all(
      chunk.map(async (item) => ({
        item,
        data: {
          fullName: item.fullName,
          email: item.email,
          password: await bcrypt.hash(item.password, BCRYPT_BULK_ROUNDS),
          rollNumber: item.roll,
          studentId: item.roll,
          role: 'STUDENT',
          sectionId: item.sectionId,
          department: item.department,
          batchYear: item.batchYear,
          college: 'BVCEC',
          organization: 'Bonam Venkatachalam Engineering College',
          accountStatus: 'ACTIVE',
          mustChangePassword: true,
          sessionVersion: 1,
          workspaceData: JSON.stringify({
            mustChangePassword: true,
            passwordStatus: 'INITIAL_PENDING',
            accountStatus: 'ACTIVE',
            tempPasswordAssigned: item.passwordAutoGenerated,
            createdAt: new Date().toISOString(),
          }),
        },
      }))
    );

    try {
      await db.user.createMany({
        data: prepared.map(p => p.data),
      });
      for (const p of prepared) {
        results.push({
          row: p.item.rowNum,
          key: p.item.roll,
          name: p.item.fullName,
          email: p.item.email,
          section: p.item.sectionName,
          password: p.item.password,
          ok: true,
          status: 'OK',
          message: `Registered ${p.item.fullName} into ${p.item.sectionName}.`,
        });
      }
    } catch {
      // Fallback per-row within this small chunk to isolate exact failing row(s)
      for (const p of prepared) {
        try {
          await db.user.create({ data: p.data });
          results.push({
            row: p.item.rowNum,
            key: p.item.roll,
            name: p.item.fullName,
            email: p.item.email,
            section: p.item.sectionName,
            password: p.item.password,
            ok: true,
            status: 'OK',
            message: `Registered ${p.item.fullName} into ${p.item.sectionName}.`,
          });
        } catch (rowErr) {
          results.push({
            row: p.item.rowNum,
            key: p.item.roll,
            name: p.item.fullName,
            ok: false,
            status: rowErr.code === 'P2002' ? 'DUPLICATE' : 'FAILED',
            message: rowErr.code === 'P2002'
              ? `Duplicate register number or email for "${p.item.roll}".`
              : rowErr.message,
          });
        }
      }
    }
  }

  return results.sort((a, b) => a.row - b.row);
}

export async function POST(req) {
  try {
    const body = await req.json().catch(() => null);
    if (!body) {
      return NextResponse.json({ success: false, error: 'Invalid JSON request body.' }, { status: 400 });
    }

    const { type, rows, rowOffset = 0, defaultSectionId = '', defaultPassword = '' } = body;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json({ success: false, error: 'No rows found in uploaded file.' }, { status: 400 });
    }

    if (rows.length > 500) {
      return NextResponse.json({ success: false, error: 'Maximum 500 rows per upload batch.' }, { status: 400 });
    }

    let results = [];
    if (type === 'class') {
      results = await handleClassBulk(rows);
    } else if (type === 'faculty') {
      results = await handleFacultyBulk(rows);
    } else if (type === 'student') {
      results = await handleStudentBulk(rows, Number(rowOffset) || 0, { defaultSectionId, defaultPassword });
    } else {
      return NextResponse.json({ success: false, error: 'Invalid bulk upload type.' }, { status: 400 });
    }

    const succeeded = results.filter(r => r.ok).length;
    const duplicates = results.filter(r => !r.ok && r.status === 'DUPLICATE').length;
    const invalid = results.filter(r => !r.ok && r.status === 'INVALID').length;
    const failed = results.filter(r => !r.ok && r.status === 'FAILED').length;

    await db.auditLog.create({
      data: {
        role: 'HOD',
        action: `BULK_${String(type).toUpperCase()}_IMPORT`,
        details: `Bulk ${type} import: ${succeeded} succeeded, ${duplicates} duplicate, ${invalid} invalid, ${failed} failed out of ${rows.length} row(s).`,
      },
    }).catch(() => null);

    return NextResponse.json({
      success: true,
      summary: { total: rows.length, succeeded, duplicates, invalid, failed },
      results,
      message: `Bulk import complete: ${succeeded} registered, ${duplicates} duplicate, ${invalid} invalid, ${failed} failed.`,
    });
  } catch (error) {
    console.error('Bulk import error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Internal server error during bulk import.' },
      { status: 500 }
    );
  }
}
