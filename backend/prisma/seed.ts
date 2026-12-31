// prisma/seed.ts
import bcrypt from 'bcryptjs';
import prisma from '../src/config/db';

async function main() {
  console.log('🌱 Starting database seeding...');

  // 1. Find or create hospital
  let hospital = await prisma.hospital.findFirst();

  if (!hospital) {
    hospital = await prisma.hospital.create({
      data: {
        name: 'Northside Regional Medical Center',
        location: 'Central District',
        code: 'HOSPILINK',
      },
    });
    console.log(`🏥 Created Hospital: ${hospital.name} (${hospital.id})`);
  } else {
    console.log(`🏥 Found Hospital: ${hospital.name} (${hospital.id})`);
  }

  // 2. Find or create admin user
  let user = await prisma.user.findUnique({
    where: { email: 'dr.rivera@curesync.com' }
  });

  if (!user) {
    const hashedPassword = await bcrypt.hash('Password123!', 12);
    user = await prisma.user.create({
      data: {
        email: 'dr.rivera@curesync.com',
        password: hashedPassword,
        name: 'Dr. Rivera',
        role: 'ADMIN',
        department: 'Emergency',
        shift: 'DAY',
        status: 'ON_DUTY',
        emailVerifiedAt: new Date(),
        hospitalId: hospital.id,
      },
    });
    console.log(`👤 Created User: ${user.name} (${user.email})`);
  } else {
    console.log(`👤 User exists: ${user.name} (${user.email})`);
  }

  // 3. Create UserSettings for admin
  const existingSettings = await prisma.userSettings.findUnique({
    where: { userId: user.id }
  });

  if (!existingSettings) {
    await prisma.userSettings.create({
      data: {
        userId: user.id,
        criticalVitalsAlerts: true,
        incidentEscalations: true,
        shiftReminders: false,
        dispatchAlerts: true,
        appointmentReminders: true,
        twoFactorAuth: false,
        autoLockIdleSessions: true,
        compactDensity: false,
        theme: 'light',
        language: 'en',
        timezone: 'UTC',
      },
    });
    console.log(`⚙️ Created UserSettings for: ${user.name}`);
  } else {
    console.log(`⚙️ UserSettings exists for: ${user.name}`);
  }

  // 4. Create Staff Members
  const staffData = [
    { name: 'Dr. Elena Mensah', email: 'elena@hospilink.com', role: 'Cardiologist', department: 'Cardiology', phone: '+1-555-0101' },
    { name: 'Dr. Anders Lindqvist', email: 'anders@hospilink.com', role: 'Intensivist', department: 'ICU', phone: '+1-555-0102' },
    { name: 'Dr. Ravi Patel', email: 'ravi@hospilink.com', role: 'Obstetrician', department: 'Maternity', phone: '+1-555-0103' },
    { name: 'Dr. Mai Nguyen', email: 'mai@hospilink.com', role: 'Pediatrician', department: 'Pediatrics', phone: '+1-555-0104' },
    { name: 'Dr. Carlos Romero', email: 'carlos@hospilink.com', role: 'Surgeon', department: 'Surgery', phone: '+1-555-0105' },
    { name: 'Dr. Jordan Carter', email: 'jordan@hospilink.com', role: 'ER Physician', department: 'Emergency', phone: '+1-555-0106' },
    { name: 'Nurse Sarah Chen', email: 'sarah@hospilink.com', role: 'Nurse', department: 'ICU', phone: '+1-555-0107' },
    { name: 'Nurse Maria Garcia', email: 'maria@hospilink.com', role: 'Nurse', department: 'Emergency', phone: '+1-555-0108' },
    { name: 'Dr. James Wilson', email: 'james@hospilink.com', role: 'Anesthesiologist', department: 'Surgery', phone: '+1-555-0109' },
    { name: 'Nurse Emily Park', email: 'emily@hospilink.com', role: 'Nurse', department: 'Maternity', phone: '+1-555-0110' },
    // Ambulance crews (linked to their unit in step 12)
    { name: 'Crew Alpha', email: 'crew.alpha@hospilink.com', role: 'Paramedic', department: 'ER', phone: '+1-555-0111' },
    { name: 'Crew Bravo', email: 'crew.bravo@hospilink.com', role: 'Paramedic', department: 'ER', phone: '+1-555-0112' },
    { name: 'Crew Charlie', email: 'crew.charlie@hospilink.com', role: 'Paramedic', department: 'ER', phone: '+1-555-0113' },
    { name: 'Paramedic Smith', email: 'smith@hospilink.com', role: 'Paramedic', department: 'ICU', phone: '+1-555-0114' },
  ];

  const createdStaff: Record<string, string> = {};

  for (const s of staffData) {
    let staff = await prisma.staff.findUnique({
      where: { email: s.email }
    });

    if (!staff) {
      staff = await prisma.staff.create({
        data: {
          ...s,
          isActive: true,
          hospitalId: hospital.id,
        },
      });
      console.log(`👨‍⚕️ Created Staff: ${staff.name} (${staff.role})`);
    } else {
      console.log(`👨‍⚕️ Staff exists: ${staff.name}`);
    }
    createdStaff[s.email] = staff.id;
  }

  // 5. Create Shifts
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  await prisma.shift.deleteMany({
    where: {
      startTime: {
        lt: today,
      },
    },
  });
  console.log('🗑️ Deleted old shifts');

  const shiftsData = [
    { staffEmail: 'elena@hospilink.com', type: 'DAY', startHour: 8, endHour: 16, dept: 'Cardiology' },
    { staffEmail: 'anders@hospilink.com', type: 'DAY', startHour: 8, endHour: 16, dept: 'ICU' },
    { staffEmail: 'mai@hospilink.com', type: 'DAY', startHour: 8, endHour: 16, dept: 'Pediatrics' },
    { staffEmail: 'carlos@hospilink.com', type: 'DAY', startHour: 8, endHour: 16, dept: 'Surgery' },
    { staffEmail: 'sarah@hospilink.com', type: 'DAY', startHour: 8, endHour: 16, dept: 'ICU' },
    { staffEmail: 'james@hospilink.com', type: 'DAY', startHour: 6, endHour: 14, dept: 'Surgery' },
    { staffEmail: 'ravi@hospilink.com', type: 'EVENING', startHour: 16, endHour: 24, dept: 'Maternity' },
    { staffEmail: 'emily@hospilink.com', type: 'EVENING', startHour: 16, endHour: 24, dept: 'Maternity' },
    { staffEmail: 'jordan@hospilink.com', type: 'NIGHT', startHour: 0, endHour: 8, dept: 'Emergency' },
    { staffEmail: 'maria@hospilink.com', type: 'NIGHT', startHour: 0, endHour: 8, dept: 'Emergency' },
  ];

  for (const shift of shiftsData) {
    const staffId = createdStaff[shift.staffEmail];
    if (!staffId) continue;

    const startTime = new Date(today.getTime() + shift.startHour * 60 * 60 * 1000);
    const endTime = new Date(today.getTime() + shift.endHour * 60 * 60 * 1000);

    await prisma.shift.create({
      data: {
        staffId,
        type: shift.type,
        startTime,
        endTime,
        department: shift.dept,
      },
    });
    console.log(`🕐 Created Shift: ${shift.type} for ${shift.staffEmail}`);
  }

  // 6. Create Patients
  const patientsData = [
    { name: 'John Smith', patientCode: 'PT-2044', department: 'General', age: 45, gender: 'MALE' as const, diagnosis: 'General Checkup' },
    { name: 'Emma Johnson', patientCode: 'PT-2045', department: 'Emergency', age: 32, gender: 'FEMALE' as const, diagnosis: 'Chest Pain' },
    { name: 'Michael Brown', patientCode: 'PT-2046', department: 'ICU', age: 67, gender: 'MALE' as const, diagnosis: 'Heart Failure' },
    { name: 'Sophia Davis', patientCode: 'PT-2047', department: 'Maternity', age: 28, gender: 'FEMALE' as const, diagnosis: 'Prenatal Care' },
    { name: 'William Wilson', patientCode: 'PT-2048', department: 'Surgery', age: 54, gender: 'MALE' as const, diagnosis: 'Appendectomy' },
    { name: 'Olivia Martinez', patientCode: 'PT-2049', department: 'Pediatrics', age: 8, gender: 'FEMALE' as const, diagnosis: 'Fever' },
    { name: 'James Anderson', patientCode: 'PT-2050', department: 'Cardiology', age: 71, gender: 'MALE' as const, diagnosis: 'Hypertension' },
    { name: 'Isabella Taylor', patientCode: 'PT-2051', department: 'Emergency', age: 19, gender: 'FEMALE' as const, diagnosis: 'Fractured Arm' },
  ];

  const createdPatients: Record<string, string> = {};

  for (const p of patientsData) {
    let patient = await prisma.patient.findUnique({
      where: { patientCode: p.patientCode }
    });

    if (!patient) {
      patient = await prisma.patient.create({
        data: {
          ...p,
          hospitalId: hospital.id,
        },
      });
      console.log(`🧑‍⚕️ Created Patient: ${patient.name} (${patient.patientCode})`);
    } else {
      console.log(`🧑‍⚕️ Patient exists: ${patient.name}`);
    }
    createdPatients[p.patientCode] = patient.id;
  }

  // 7. Create Vitals
  const vitalsData = [
    { patientCode: 'PT-2044', heartRate: 72, systolicBP: 120, diastolicBP: 80, spO2: 98, temperature: 36.5, respiratoryRate: 16 },
    { patientCode: 'PT-2045', heartRate: 95, systolicBP: 135, diastolicBP: 85, spO2: 96, temperature: 37.1, respiratoryRate: 18 },
    { patientCode: 'PT-2046', heartRate: 110, systolicBP: 150, diastolicBP: 90, spO2: 92, temperature: 38.2, respiratoryRate: 22 },
    { patientCode: 'PT-2047', heartRate: 80, systolicBP: 110, diastolicBP: 70, spO2: 99, temperature: 36.8, respiratoryRate: 14 },
    { patientCode: 'PT-2048', heartRate: 65, systolicBP: 125, diastolicBP: 78, spO2: 97, temperature: 36.4, respiratoryRate: 15 },
  ];

  for (const v of vitalsData) {
    const patientId = createdPatients[v.patientCode];
    if (!patientId) continue;

    const existing = await prisma.patientVitals.findFirst({
      where: { patientId },
      orderBy: { recordedAt: 'desc' },
    });

    if (!existing) {
      await prisma.patientVitals.create({
        data: {
          patientId,
          heartRate: v.heartRate,
          systolicBP: v.systolicBP,
          diastolicBP: v.diastolicBP,
          spO2: v.spO2,
          temperature: v.temperature,
          respiratoryRate: v.respiratoryRate,
          recordedBy: user.id,
          isCritical: v.heartRate > 100 || v.systolicBP > 140 || v.spO2 < 95 || v.temperature > 37.5,
        },
      });
      console.log(`📊 Created Vitals for ${v.patientCode}`);
    }
  }

  // 8. Create Wards
  const wardsData = [
    { name: 'ICU Ward', floor: 1 },
    { name: 'Emergency Ward', floor: 1 },
    { name: 'Surgery Ward', floor: 2 },
    { name: 'Maternity Ward', floor: 2 },
    { name: 'General Ward', floor: 3 },
  ];

  const wards: Record<string, string> = {};

  for (const wardData of wardsData) {
    let ward = await prisma.ward.findFirst({
      where: { name: wardData.name, hospitalId: hospital.id }
    });

    if (!ward) {
      ward = await prisma.ward.create({
        data: {
          ...wardData,
          hospitalId: hospital.id,
        },
      });
      console.log(`🏥 Created Ward: ${ward.name}`);
    } else {
      console.log(`🏥 Ward exists: ${ward.name}`);
    }
    wards[wardData.name] = ward.id;
  }

  // 9. Create Beds
  const bedsData = [
    { bedNumber: 'ICU-01', wardName: 'ICU Ward', status: 'OCCUPIED' as const },
    { bedNumber: 'ICU-02', wardName: 'ICU Ward', status: 'AVAILABLE' as const },
    { bedNumber: 'ICU-03', wardName: 'ICU Ward', status: 'CLEANING' as const },
    { bedNumber: 'ER-01', wardName: 'Emergency Ward', status: 'AVAILABLE' as const },
    { bedNumber: 'ER-02', wardName: 'Emergency Ward', status: 'OCCUPIED' as const },
    { bedNumber: 'SR-01', wardName: 'Surgery Ward', status: 'OCCUPIED' as const },
    { bedNumber: 'SR-02', wardName: 'Surgery Ward', status: 'AVAILABLE' as const },
    { bedNumber: 'MT-01', wardName: 'Maternity Ward', status: 'AVAILABLE' as const },
    { bedNumber: 'MT-02', wardName: 'Maternity Ward', status: 'OCCUPIED' as const },
  ];

  for (const bedData of bedsData) {
    const wardId = wards[bedData.wardName];
    if (!wardId) continue;

    const existing = await prisma.bed.findFirst({
      where: { bedNumber: bedData.bedNumber, wardId }
    });

    if (!existing) {
      await prisma.bed.create({
        data: {
          bedNumber: bedData.bedNumber,
          wardId,
          status: bedData.status,
          hospitalId: hospital.id,
        },
      });
      console.log(`🛏️ Created Bed: ${bedData.bedNumber}`);
    }
  }

  // A bed is OCCUPIED only while a patient lies in it: give each seeded occupied bed its patient.
  const bedPatients: Record<string, string> = { 'ICU-01': 'PT-2046', 'ER-02': 'PT-2045', 'SR-01': 'PT-2048', 'MT-02': 'PT-2047' };
  for (const [bedNumber, patientCode] of Object.entries(bedPatients)) {
    const bed = await prisma.bed.findFirst({ where: { bedNumber, hospitalId: hospital.id, status: 'OCCUPIED', patient: { is: null } } });
    const patientId = createdPatients[patientCode];
    if (bed && patientId) {
      await prisma.patient.updateMany({ where: { id: patientId, bedId: null }, data: { bedId: bed.id } });
    }
  }

  // 10. Create Appointments
  console.log('📅 Creating appointments...');

  const appointmentsData = [
    {
      patientCode: 'PT-2044',
      staffEmail: 'elena@hospilink.com',
      type: 'CONSULTATION',
      scheduledAt: new Date(today.getTime() + 8 * 60 * 60 * 1000),
      duration: 30,
      department: 'Cardiology',
      room: 'C-214',
      status: 'SCHEDULED'
    },
    {
      patientCode: 'PT-2045',
      staffEmail: 'carlos@hospilink.com',
      type: 'SURGERY',
      scheduledAt: new Date(today.getTime() + 9 * 60 * 60 * 1000),
      duration: 60,
      department: 'Surgery',
      room: 'OR-3',
      status: 'SCHEDULED'
    },
    {
      patientCode: 'PT-2046',
      staffEmail: 'elena@hospilink.com',
      type: 'IMAGING',
      scheduledAt: new Date(today.getTime() + 10 * 60 * 60 * 1000),
      duration: 45,
      department: 'Cardiology',
      room: 'RAD-1',
      status: 'SCHEDULED'
    },
    {
      patientCode: 'PT-2047',
      staffEmail: 'ravi@hospilink.com',
      type: 'FOLLOW_UP',
      scheduledAt: new Date(today.getTime() + 11 * 60 * 60 * 1000),
      duration: 30,
      department: 'Maternity',
      room: 'M-119',
      status: 'SCHEDULED'
    },
    {
      patientCode: 'PT-2048',
      staffEmail: 'carlos@hospilink.com',
      type: 'SURGERY',
      scheduledAt: new Date(today.getTime() + 13 * 60 * 60 * 1000),
      duration: 90,
      department: 'Surgery',
      room: 'OR-1',
      status: 'SCHEDULED'
    },
  ];

  for (const apt of appointmentsData) {
    const patientId = createdPatients[apt.patientCode];
    const doctorId = createdStaff[apt.staffEmail];

    if (!patientId || !doctorId) {
      console.log(`⚠️ Skipping appointment: patient=${apt.patientCode} or doctor=${apt.staffEmail} not found`);
      continue;
    }

    const existing = await prisma.appointment.findFirst({
      where: {
        patientId,
        doctorId,
        scheduledAt: apt.scheduledAt,
      },
    });

    if (!existing) {
      await prisma.appointment.create({
        data: {
          patientId,
          doctorId,
          scheduledAt: apt.scheduledAt,
          type: apt.type,
          status: apt.status,
          department: apt.department,
          room: apt.room,
          duration: apt.duration,
        },
      });
      console.log(`📅 Created Appointment: ${apt.type} for ${apt.patientCode}`);
    } else {
      console.log(`📅 Appointment exists: ${apt.type} for ${apt.patientCode}`);
    }
  }

  // 11. Create Incidents
  const incidentsData = [
    {
      code: 'INC-0091',
      title: 'Multi-vehicle collision — Highway 9',
      description: 'Mass casualty event involving 12 vehicles',
      type: 'OTHER',
      severity: 'CRITICAL',
      status: 'ACTIVE',
      location: 'ER Bay 1-3',
      teams: 4,
      progress: 62,
      triageLevel: 'RED',
      reportedBy: 'EMS-001',
    },
    {
      code: 'INC-0092',
      title: 'Industrial chemical exposure',
      description: 'Chlorine gas leak at manufacturing plant',
      type: 'OTHER',
      severity: 'CRITICAL',
      status: 'ACTIVE',
      location: 'Decon Unit',
      teams: 3,
      progress: 40,
      triageLevel: 'RED',
      reportedBy: 'HazMat-01',
    },
    {
      code: 'INC-0093',
      title: 'Structure fire — residential block',
      description: 'Apartment complex fire with multiple casualties',
      type: 'OTHER',
      severity: 'ELEVATED',
      status: 'ACTIVE',
      location: 'Triage Tent A',
      teams: 2,
      progress: 75,
      triageLevel: 'YELLOW',
      reportedBy: 'Fire-03',
    },
  ];

  for (const inc of incidentsData) {
    const existing = await prisma.incident.findUnique({
      where: { hospitalId_code: { hospitalId: hospital.id, code: inc.code } },
    });

    if (!existing) {
      await prisma.incident.create({ data: { ...inc, hospitalId: hospital.id } });
      console.log(`🚨 Created Incident: ${inc.code} — ${inc.title}`);
    } else {
      console.log(`🚨 Incident exists: ${inc.code}`);
    }
  }

  // 12. Create Dispatch Units
  const units = await prisma.dispatchUnit.createMany({
    data: ([
      {
        unitCode: 'AMB-04',
        unitType: 'AMBULANCE',
        status: 'EN_ROUTE',
        department: 'ER',
        eta: 4,
      },
      {
        unitCode: 'AMB-09',
        unitType: 'AMBULANCE',
        status: 'ON_SCENE',
        department: 'ER',
      },
      {
        unitCode: 'AMB-12',
        unitType: 'AMBULANCE',
        status: 'AVAILABLE',
        department: 'ER',
      },
      {
        unitCode: 'PAR-01',
        unitType: 'PARAMEDIC',
        status: 'AVAILABLE',
        department: 'ICU',
      },
    ] as const).map((u) => ({ ...u, hospitalId: hospital.id })),
  });
  console.log(`🚑 Created ${units.count} dispatch units`);

  // Crew = Staff.dispatchUnitId
  for (const [unitCode, crewEmail] of [
    ['AMB-04', 'crew.alpha@hospilink.com'],
    ['AMB-09', 'crew.bravo@hospilink.com'],
    ['AMB-12', 'crew.charlie@hospilink.com'],
    ['PAR-01', 'smith@hospilink.com'],
  ] as const) {
    const unit = await prisma.dispatchUnit.findUnique({ where: { hospitalId_unitCode: { hospitalId: hospital.id, unitCode } } });
    if (unit) await prisma.staff.update({ where: { email: crewEmail }, data: { dispatchUnitId: unit.id } });
  }

  // 13. Create Dispatch Calls
  const calls = await prisma.dispatchCall.createMany({
    data: ([
      {
        type: 'Cardiac arrest',
        location: '14 Elm St',
        priority: 'CRITICAL',
        status: 'ASSIGNED',
      },
      {
        type: 'MVC',
        location: 'Highway 9 mile 22',
        priority: 'HIGH',
        status: 'ASSIGNED',
      },
    ] as const).map((c) => ({ ...c, hospitalId: hospital.id })),
  });
  console.log(`📞 Created ${calls.count} dispatch calls`);

  // Starter drug catalogue (idempotent: unique per hospital + name + form + strength)
  const meds = await prisma.medication.createMany({
    data: [
      // unitPriceMinor = price per unit in minor currency units; stock starts at 0 until a delivery is received in the UI.
      { name: 'Paracetamol', genericName: 'Acetaminophen', form: 'tablet', strength: '500 mg', unitPriceMinor: 25, reorderLevel: 100 },
      { name: 'Ibuprofen', genericName: 'Ibuprofen', form: 'tablet', strength: '400 mg', unitPriceMinor: 30, reorderLevel: 100 },
      { name: 'Amoxicillin', genericName: 'Amoxicillin', form: 'capsule', strength: '500 mg', unitPriceMinor: 60, reorderLevel: 60 },
      { name: 'Ceftriaxone', genericName: 'Ceftriaxone', form: 'injection', strength: '1 g', unitPriceMinor: 250, reorderLevel: 20 },
      { name: 'Metformin', genericName: 'Metformin', form: 'tablet', strength: '850 mg', unitPriceMinor: 40, reorderLevel: 60 },
    ].map((m) => ({ ...m, hospitalId: hospital.id })),
    skipDuplicates: true,
  });
  console.log(`💊 Created ${meds.count} medications`);

  console.log('✅ Seeding completed successfully!');
}

main()
  .catch((e) => {
    console.error('❌ Error while seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });