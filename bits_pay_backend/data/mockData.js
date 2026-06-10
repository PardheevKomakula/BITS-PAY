// Mock data for BITS PAY system
// This is used as fallback when Firebase is not available

const students = [
  {
    hallTicket: "23C31A05A3",
    name: "Keerthana",
    course: "B.Tech Computer Science Engineering",
    year: "3rd Year",
    section: "A",
    email: "keerthana@bitswgl.ac.in",
    phone: "+91 9876543210",
    avatarUrl: null,
    totalOutstanding: 99781,
    totalPaid: 122889,
    createdAt: new Date("2023-08-01"),
    updatedAt: new Date("2024-11-14"),
  },
];

const users = [
  {
    id: "user_001",
    hallTicket: "23C31A05A3",
    email: "keerthana@bitswgl.ac.in",
    fullName: "Keerthana",
    password: "$2b$10$hashedPasswordExample", // This would be a real hashed password
    emailVerified: true,
    createdAt: new Date("2023-08-01"),
    updatedAt: new Date("2024-11-14"),
  },
];

const feeHeads = [
  {
    id: "fee_001",
    name: "Tuition Fee",
    totalAmount: 133711,
    paidAmount: 38026,
    dueAmount: 95685,
    dueDate: new Date("2024-12-31"),
    minPayment: 10000,
    category: "Academic",
    isFullPaymentOnly: false,
  },
  {
    id: "fee_002",
    name: "Hostel Fee",
    totalAmount: 65662,
    paidAmount: 63732,
    dueAmount: 1930,
    dueDate: new Date("2024-12-15"),
    minPayment: 1000,
    category: "Accommodation",
    isFullPaymentOnly: false,
  },
  {
    id: "fee_003",
    name: "Library Fee",
    totalAmount: 2440,
    paidAmount: 2440,
    dueAmount: 0,
    dueDate: new Date("2024-11-30"),
    minPayment: 500,
    category: "Academic",
    isFullPaymentOnly: true,
  },
  {
    id: "fee_004",
    name: "CRT Fee",
    totalAmount: 4563,
    paidAmount: 3814,
    dueAmount: 749,
    dueDate: new Date("2024-12-20"),
    minPayment: 500,
    category: "Technology",
    isFullPaymentOnly: false,
  },
  {
    id: "fee_005",
    name: "University Fee",
    totalAmount: 14877,
    paidAmount: 14877,
    dueAmount: 0,
    dueDate: new Date("2024-11-25"),
    minPayment: 1000,
    category: "Administrative",
    isFullPaymentOnly: true,
  },
  {
    id: "fee_006",
    name: "Miscellaneous",
    totalAmount: 1417,
    paidAmount: 0,
    dueAmount: 1417,
    dueDate: new Date("2024-12-10"),
    minPayment: 500,
    category: "General",
    isFullPaymentOnly: false,
  },
];

const paymentTransactions = [
  {
    paymentId: "pay_001",
    hallTicket: "23C31A05A3",
    amount: 38026,
    method: "UPI",
    status: "success",
    createdAt: new Date("2024-11-10"),
    receiptNumber: "RCP001",
    feeHeadId: "fee_001",
    feeHeadName: "Tuition Fee",
  },
  {
    paymentId: "pay_002",
    hallTicket: "23C31A05A3",
    amount: 63732,
    method: "Net Banking",
    status: "success",
    createdAt: new Date("2024-11-08"),
    receiptNumber: "RCP002",
    feeHeadId: "fee_002",
    feeHeadName: "Hostel Fee",
  },
];

// OTP storage (in-memory for development)
const otpStorage = new Map();

module.exports = {
  students,
  users,
  feeHeads,
  paymentTransactions,
  otpStorage,
};
