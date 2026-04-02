const bcrypt = require('bcryptjs');
const { getDb, queryOne, runSql } = require('./db');

async function seed() {
  console.log('🌱 Seeding database...\n');

  await getDb(); // Initialize db first

  const teacherPassword = await bcrypt.hash('teacher123', 12);
  const studentPassword = await bcrypt.hash('student123', 12);

  try {
    const existingTeacher = queryOne('SELECT id FROM users WHERE email = ?', ['teacher@smartattend.com']);
    if (!existingTeacher) {
      runSql(
        'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
        ['Prof. Sharma', 'teacher@smartattend.com', teacherPassword, 'teacher']
      );
      console.log('✅ Teacher created: teacher@smartattend.com / teacher123');
    } else {
      console.log('⚠️  Teacher already exists');
    }
  } catch (e) {
    console.log('⚠️  Teacher already exists');
  }

  const students = [
    { name: 'Rahul Kumar', email: 'rahul@smartattend.com' },
    { name: 'Priya Singh', email: 'priya@smartattend.com' },
    { name: 'Amit Patel', email: 'amit@smartattend.com' },
  ];

  for (const s of students) {
    try {
      const existing = queryOne('SELECT id FROM users WHERE email = ?', [s.email]);
      if (!existing) {
        runSql(
          'INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)',
          [s.name, s.email, studentPassword, 'student']
        );
        console.log(`✅ Student created: ${s.email} / student123`);
      } else {
        console.log(`⚠️  ${s.email} already exists`);
      }
    } catch (e) {
      console.log(`⚠️  ${s.email} already exists`);
    }
  }

  console.log('\n🎉 Seeding complete!');
}

seed();
