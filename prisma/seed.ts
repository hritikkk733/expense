import { db } from '../src/lib/db'

async function main() {
  console.log('🌱 Seeding database...')

  // Clean existing data (in reverse dependency order)
  console.log('🧹 Cleaning existing data...')
  await db.notification.deleteMany()
  await db.auditLog.deleteMany()
  await db.expenseApproval.deleteMany()
  await db.expense.deleteMany()
  await db.approvalRule.deleteMany()
  await db.expenseCategory.deleteMany()
  await db.user.deleteMany()

  // ─── USERS ────────────────────────────────────────────────────────
  console.log('👤 Creating users...')

  // 1. Finance
  const financeUser = await db.user.create({
    data: {
      email: 'finance@company.com',
      name: 'Priya Sharma',
      password: 'hashed:password123',
      role: 'FINANCE',
      department: 'Finance',
    },
  })

  // 2. Senior Manager
  const srManagerUser = await db.user.create({
    data: {
      email: 'srmanager@company.com',
      name: 'Rajesh Kumar',
      password: 'hashed:password123',
      role: 'SENIOR_MANAGER',
      department: 'Operations',
    },
  })

  // 3. Manager (Engineering) - reports to Sr Manager
  const managerUser = await db.user.create({
    data: {
      email: 'manager@company.com',
      name: 'Anita Desai',
      password: 'hashed:password123',
      role: 'MANAGER',
      department: 'Engineering',
      managerId: srManagerUser.id,
    },
  })

  // 4. Manager 2 (Marketing) - reports to Sr Manager
  const manager2User = await db.user.create({
    data: {
      email: 'manager2@company.com',
      name: 'Deepak Mehta',
      password: 'hashed:password123',
      role: 'MANAGER',
      department: 'Marketing',
      managerId: srManagerUser.id,
    },
  })

  // 5. Employee 1 - reports to Manager (Engineering)
  const employeeUser = await db.user.create({
    data: {
      email: 'employee@company.com',
      name: 'Ravi Patel',
      password: 'hashed:password123',
      role: 'EMPLOYEE',
      department: 'Engineering',
      managerId: managerUser.id,
    },
  })

  // 6. Employee 2 - reports to Manager (Engineering)
  const employee2User = await db.user.create({
    data: {
      email: 'employee2@company.com',
      name: 'Meera Singh',
      password: 'hashed:password123',
      role: 'EMPLOYEE',
      department: 'Engineering',
      managerId: managerUser.id,
    },
  })

  // 7. IT Head
  const itHeadUser = await db.user.create({
    data: {
      email: 'ithead@company.com',
      name: 'Vikram Rao',
      password: 'hashed:password123',
      role: 'IT_HEAD',
      department: 'IT',
    },
  })

  // 8. HR
  const hrUser = await db.user.create({
    data: {
      email: 'hr@company.com',
      name: 'Sunita Joshi',
      password: 'hashed:password123',
      role: 'HR',
      department: 'Human Resources',
    },
  })

  console.log(`  ✅ Created 8 users`)

  // ─── EXPENSE CATEGORIES ───────────────────────────────────────────
  console.log('📂 Creating expense categories...')

  const foodCategory = await db.expenseCategory.create({
    data: { name: 'Food', icon: 'UtensilsCrossed' },
  })
  const travelCategory = await db.expenseCategory.create({
    data: { name: 'Travel', icon: 'Plane' },
  })
  const itAssetsCategory = await db.expenseCategory.create({
    data: { name: 'IT Assets', icon: 'Monitor' },
  })
  const medicalCategory = await db.expenseCategory.create({
    data: { name: 'Medical', icon: 'Heart' },
  })
  const officeSuppliesCategory = await db.expenseCategory.create({
    data: { name: 'Office Supplies', icon: 'Package' },
  })
  const trainingCategory = await db.expenseCategory.create({
    data: { name: 'Training', icon: 'GraduationCap' },
  })
  const entertainmentCategory = await db.expenseCategory.create({
    data: { name: 'Entertainment', icon: 'Music' },
  })
  const communicationCategory = await db.expenseCategory.create({
    data: { name: 'Communication', icon: 'Phone' },
  })

  console.log(`  ✅ Created 8 expense categories`)

  // ─── APPROVAL RULES ───────────────────────────────────────────────
  console.log('📋 Creating approval rules...')

  // Default rules (no category, priority 0)
  await db.approvalRule.create({
    data: {
      minAmount: 0,
      maxAmount: 1000,
      levelSequence: 'MANAGER',
      priority: 0,
    },
  })

  await db.approvalRule.create({
    data: {
      minAmount: 1001,
      maxAmount: 10000,
      levelSequence: 'MANAGER,SENIOR_MANAGER',
      priority: 0,
    },
  })

  await db.approvalRule.create({
    data: {
      minAmount: 10001,
      maxAmount: 50000,
      levelSequence: 'MANAGER,SENIOR_MANAGER,FINANCE',
      priority: 0,
    },
  })

  await db.approvalRule.create({
    data: {
      minAmount: 50001,
      maxAmount: null,
      levelSequence: 'MANAGER,SENIOR_MANAGER,FINANCE',
      priority: 0,
    },
  })

  // Category-based overrides (higher priority)
  // Food: ₹0–2,000 → MANAGER
  await db.approvalRule.create({
    data: {
      categoryId: foodCategory.id,
      minAmount: 0,
      maxAmount: 2000,
      levelSequence: 'MANAGER',
      priority: 10,
    },
  })

  // Travel: ₹0–10,000 → MANAGER,SENIOR_MANAGER
  await db.approvalRule.create({
    data: {
      categoryId: travelCategory.id,
      minAmount: 0,
      maxAmount: 10000,
      levelSequence: 'MANAGER,SENIOR_MANAGER',
      priority: 10,
    },
  })

  // Travel: ₹10,001+ → MANAGER,SENIOR_MANAGER,FINANCE
  await db.approvalRule.create({
    data: {
      categoryId: travelCategory.id,
      minAmount: 10001,
      maxAmount: null,
      levelSequence: 'MANAGER,SENIOR_MANAGER,FINANCE',
      priority: 10,
    },
  })

  // IT Assets: all amounts → MANAGER,IT_HEAD,FINANCE
  await db.approvalRule.create({
    data: {
      categoryId: itAssetsCategory.id,
      minAmount: 0,
      maxAmount: null,
      levelSequence: 'MANAGER,IT_HEAD,FINANCE',
      priority: 10,
    },
  })

  // Medical: all amounts → HR,FINANCE
  await db.approvalRule.create({
    data: {
      categoryId: medicalCategory.id,
      minAmount: 0,
      maxAmount: null,
      levelSequence: 'HR,FINANCE',
      priority: 10,
    },
  })

  console.log(`  ✅ Created 9 approval rules`)

  // ─── SAMPLE EXPENSES ──────────────────────────────────────────────
  console.log('💰 Creating sample expenses...')

  const now = new Date()
  const recentDate = (daysAgo: number) => {
    const d = new Date(now)
    d.setDate(d.getDate() - daysAgo)
    return d
  }

  // 1. Team Lunch - Food - ₹1,500 - APPROVED
  const expense1 = await db.expense.create({
    data: {
      title: 'Team Lunch',
      description: 'Team lunch for sprint celebration',
      amount: 1500,
      status: 'APPROVED',
      currentLevel: 1,
      totalLevels: 1,
      expenseDate: recentDate(5),
      userId: employeeUser.id,
      categoryId: foodCategory.id,
    },
  })

  // Approval for expense 1: Manager approved
  await db.expenseApproval.create({
    data: {
      expenseId: expense1.id,
      approverId: managerUser.id,
      level: 0,
      status: 'APPROVED',
      remarks: 'Approved - team event',
    },
  })

  // 2. Flight to Delhi - Travel - ₹8,500 - PENDING
  const expense2 = await db.expense.create({
    data: {
      title: 'Flight to Delhi',
      description: 'Business trip flight booking',
      amount: 8500,
      status: 'PENDING',
      currentLevel: 0,
      totalLevels: 2,
      expenseDate: recentDate(2),
      userId: employeeUser.id,
      categoryId: travelCategory.id,
    },
  })

  // First approval entry for expense 2: pending with manager
  await db.expenseApproval.create({
    data: {
      expenseId: expense2.id,
      approverId: managerUser.id,
      level: 0,
      status: 'PENDING',
    },
  })

  // 3. Laptop Monitor - IT Assets - ₹25,000 - PENDING
  const expense3 = await db.expense.create({
    data: {
      title: 'Laptop Monitor',
      description: 'External monitor for development work',
      amount: 25000,
      status: 'PENDING',
      currentLevel: 0,
      totalLevels: 3,
      expenseDate: recentDate(1),
      userId: employeeUser.id,
      categoryId: itAssetsCategory.id,
    },
  })

  // First approval entry for expense 3: pending with manager
  await db.expenseApproval.create({
    data: {
      expenseId: expense3.id,
      approverId: managerUser.id,
      level: 0,
      status: 'PENDING',
    },
  })

  // 4. Medical Checkup - Medical - ₹3,500 - REJECTED
  const expense4 = await db.expense.create({
    data: {
      title: 'Medical Checkup',
      description: 'Annual medical checkup reimbursement',
      amount: 3500,
      status: 'REJECTED',
      currentLevel: 1,
      totalLevels: 2,
      expenseDate: recentDate(7),
      userId: employeeUser.id,
      categoryId: medicalCategory.id,
    },
  })

  // Approval entries for expense 4: HR approved, Finance rejected
  await db.expenseApproval.create({
    data: {
      expenseId: expense4.id,
      approverId: hrUser.id,
      level: 0,
      status: 'APPROVED',
      remarks: 'Medical expense is valid',
    },
  })
  await db.expenseApproval.create({
    data: {
      expenseId: expense4.id,
      approverId: financeUser.id,
      level: 1,
      status: 'REJECTED',
      remarks: 'Receipt not attached properly',
    },
  })

  // 5. Office Stationery - Office Supplies - ₹800 - PAID
  const expense5 = await db.expense.create({
    data: {
      title: 'Office Stationery',
      description: 'Notebooks, pens, and other supplies',
      amount: 800,
      status: 'PAID',
      currentLevel: 1,
      totalLevels: 1,
      expenseDate: recentDate(10),
      userId: employeeUser.id,
      categoryId: officeSuppliesCategory.id,
    },
  })

  // Approval for expense 5: Manager approved (then paid)
  await db.expenseApproval.create({
    data: {
      expenseId: expense5.id,
      approverId: managerUser.id,
      level: 0,
      status: 'APPROVED',
      remarks: 'Approved',
    },
  })

  console.log(`  ✅ Created 5 sample expenses with approvals`)

  // ─── NOTIFICATIONS ────────────────────────────────────────────────
  console.log('🔔 Creating notifications...')

  await db.notification.create({
    data: {
      userId: employeeUser.id,
      title: 'Expense Approved',
      message: 'Your expense "Team Lunch" has been approved by Anita Desai.',
      type: 'SUCCESS',
      link: `/expenses/${expense1.id}`,
    },
  })

  await db.notification.create({
    data: {
      userId: employeeUser.id,
      title: 'Expense Rejected',
      message: 'Your expense "Medical Checkup" has been rejected by Priya Sharma. Reason: Receipt not attached properly.',
      type: 'ERROR',
      link: `/expenses/${expense4.id}`,
    },
  })

  await db.notification.create({
    data: {
      userId: employeeUser.id,
      title: 'Payment Processed',
      message: 'Your expense "Office Stationery" of ₹800 has been paid.',
      type: 'SUCCESS',
      link: `/expenses/${expense5.id}`,
    },
  })

  await db.notification.create({
    data: {
      userId: employeeUser.id,
      title: 'Pending Approval',
      message: 'Your expense "Flight to Delhi" is awaiting approval from Anita Desai.',
      type: 'INFO',
      link: `/expenses/${expense2.id}`,
    },
  })

  // Also add a notification for the manager about pending approvals
  await db.notification.create({
    data: {
      userId: managerUser.id,
      title: 'New Expense for Approval',
      message: 'Ravi Patel has submitted a new expense "Flight to Delhi" (₹8,500) for your approval.',
      type: 'INFO',
      link: `/expenses/${expense2.id}`,
    },
  })

  await db.notification.create({
    data: {
      userId: managerUser.id,
      title: 'New Expense for Approval',
      message: 'Ravi Patel has submitted a new expense "Laptop Monitor" (₹25,000) for your approval.',
      type: 'INFO',
      link: `/expenses/${expense3.id}`,
    },
  })

  console.log(`  ✅ Created 6 notifications`)

  // ─── VERIFICATION ─────────────────────────────────────────────────
  console.log('\n📊 Data verification:')
  const userCount = await db.user.count()
  const categoryCount = await db.expenseCategory.count()
  const ruleCount = await db.approvalRule.count()
  const expenseCount = await db.expense.count()
  const approvalCount = await db.expenseApproval.count()
  const notifCount = await db.notification.count()

  console.log(`  Users:            ${userCount}`)
  console.log(`  Categories:       ${categoryCount}`)
  console.log(`  Approval Rules:   ${ruleCount}`)
  console.log(`  Expenses:         ${expenseCount}`)
  console.log(`  Approvals:        ${approvalCount}`)
  console.log(`  Notifications:    ${notifCount}`)

  console.log('\n✅ Seed completed successfully!')
}

main()
  .catch((e) => {
    console.error('❌ Seed failed:', e)
    process.exit(1)
  })
  .finally(async () => {
    await db.$disconnect()
  })
