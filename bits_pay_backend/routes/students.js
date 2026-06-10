const express = require("express");
const { students, feeHeads, paymentTransactions } = require("../data/mockData");
const { calculateCurrentYear } = require("../utils/yearCalculator");

const router = express.Router();

// Verify token middleware
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(" ")[1];
  if (!token) {
    return res.status(401).json({
      success: false,
      message: "Access token required",
    });
  }
  next();
};

// Get student profile
router.get("/profile/:hallTicket", verifyToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    const firebaseService = require("../services/firebaseService");

    // Get student from Firebase
    const studentData = await firebaseService.getStudentByHallTicket(hallTicket.toUpperCase());

    if (studentData) {
      return res.json({
        success: true,
        student: {
          hallTicket: studentData.hallTicket,
          name: studentData.fullName || studentData.name,
          course: studentData.branch || studentData.course || "B.Tech",
          year: calculateCurrentYear(studentData.hallTicket),
          section: studentData.section,
          email: studentData.email,
          phone: studentData.phone,
          avatarUrl: studentData.avatarUrl || null,
          totalOutstanding: parseFloat(studentData.totalOutstanding) || 0,
          totalPaid: parseFloat(studentData.totalPaid) || 0,
          createdAt: studentData.createdAt?.toDate ? studentData.createdAt.toDate() : new Date(),
          updatedAt: studentData.updatedAt?.toDate ? studentData.updatedAt.toDate() : new Date(),
        },
      });
    }

    // Fallback to mock data
    const student = students.find(
      (s) => s.hallTicket === hallTicket.toUpperCase()
    );
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    res.json({
      success: true,
      student: {
        hallTicket: student.hallTicket,
        name: student.name,
        course: student.course,
        year: student.year,
        section: student.section,
        email: student.email,
        phone: student.phone,
        avatarUrl: student.avatarUrl,
        totalOutstanding: student.totalOutstanding,
        totalPaid: student.totalPaid,
        createdAt: student.createdAt,
        updatedAt: student.updatedAt,
      },
    });
  } catch (error) {
    console.error("Get student profile error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get student profile",
    });
  }
});

// Get student dashboard data
router.get("/dashboard/:hallTicket", verifyToken, async (req, res) => {
  try {
    const { hallTicket } = req.params;
    const firebaseService = require("../services/firebaseService");

    let student = null;

    // Get student from Firebase
    const studentData = await firebaseService.getStudentByHallTicket(hallTicket.toUpperCase());

    if (studentData) {
      student = {
        hallTicket: studentData.hallTicket,
        name: studentData.fullName || studentData.name,
        course: studentData.branch || studentData.course || "B.Tech",
        year: calculateCurrentYear(studentData.hallTicket),
        section: studentData.section,
        totalOutstanding: parseFloat(studentData.totalOutstanding) || 0,
        totalPaid: parseFloat(studentData.totalPaid) || 0,
      };
    }

    // Fallback to mock data
    if (!student) {
      const mockStudent = students.find(
        (s) => s.hallTicket === hallTicket.toUpperCase()
      );
      if (!mockStudent) {
        return res.status(404).json({
          success: false,
          message: "Student not found",
        });
      }
      student = mockStudent;
    }

    // Get fee heads from Firebase
    let feeSummary = [];
    let totalFees = 0;
    let totalPaid = 0;
    let totalDue = 0;

    const feeHeads = await firebaseService.getStudentFees(hallTicket.toUpperCase());

    feeHeads.forEach((fee) => {
      const feeTotal = fee.totalAmount;
      const feePaid = fee.paidAmount;
      const feeDue = fee.dueAmount;
      
      feeSummary.push({
        id: fee.id,
        name: fee.name,
        totalAmount: feeTotal,
        paidAmount: feePaid,
        dueAmount: feeDue,
        dueDate: fee.dueDate?.toDate ? fee.dueDate.toDate() : new Date(),
        minPayment: fee.minPayment,
        category: fee.category || "General",
        isFullPaymentOnly: fee.isFullPaymentOnly || false,
        isOverdue: fee.dueDate ? new Date() > (fee.dueDate.toDate ? fee.dueDate.toDate() : fee.dueDate) : false,
        paymentProgress: feeTotal > 0 ? Math.round((feePaid / feeTotal) * 100) : 0
      });

      totalFees += feeTotal;
      totalPaid += feePaid;
      totalDue += feeDue;
    });

    // Get recent transactions
    const recentTransactions = paymentTransactions
      .filter((t) => t.status === "success")
      .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 5);
    const overdueFees = feeSummary.filter((fee) => fee.isOverdue).length;

    res.json({
      success: true,
      dashboard: {
        student: {
          hallTicket: student.hallTicket,
          name: student.name,
          course: student.course,
          year: student.year,
          section: student.section,
        },
        summary: {
          totalFees,
          totalPaid,
          totalDue,
          overdueFees,
          paymentProgress:
            totalFees > 0 ? Math.round((totalPaid / totalFees) * 100) : 0,
        },
        feeHeads: feeSummary,
        recentTransactions: recentTransactions.map((t) => ({
          paymentId: t.paymentId,
          amount: t.amount,
          method: t.method,
          status: t.status,
          createdAt: t.createdAt,
          receiptNumber: t.receiptNumber,
        })),
      },
    });
  } catch (error) {
    console.error("Get dashboard error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get dashboard data",
    });
  }
});

// Get all students (for admin purposes)
router.get("/all", verifyToken, (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;

    let filteredStudents = students;

    // Search filter
    if (search) {
      const searchTerm = search.toLowerCase();
      filteredStudents = students.filter(
        (student) =>
          student.name.toLowerCase().includes(searchTerm) ||
          student.hallTicket.toLowerCase().includes(searchTerm) ||
          student.course.toLowerCase().includes(searchTerm) ||
          student.email.toLowerCase().includes(searchTerm)
      );
    }

    // Pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + parseInt(limit);
    const paginatedStudents = filteredStudents.slice(startIndex, endIndex);

    res.json({
      success: true,
      students: paginatedStudents.map((student) => ({
        hallTicket: student.hallTicket,
        name: student.name,
        course: student.course,
        year: student.year,
        section: student.section,
        email: student.email,
        totalOutstanding: student.totalOutstanding,
        totalPaid: student.totalPaid,
      })),
      pagination: {
        currentPage: parseInt(page),
        totalPages: Math.ceil(filteredStudents.length / limit),
        totalStudents: filteredStudents.length,
        hasNext: endIndex < filteredStudents.length,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Get all students error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get students",
    });
  }
});

// Update student profile
router.put("/profile/:hallTicket", verifyToken, (req, res) => {
  try {
    const { hallTicket } = req.params;
    const { name, email, phone } = req.body;

    const studentIndex = students.findIndex(
      (s) => s.hallTicket === hallTicket.toUpperCase()
    );
    if (studentIndex === -1) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    // Update student data
    if (name) students[studentIndex].name = name;
    if (email) students[studentIndex].email = email;
    if (phone) students[studentIndex].phone = phone;
    students[studentIndex].updatedAt = new Date();

    res.json({
      success: true,
      message: "Profile updated successfully",
      student: {
        hallTicket: students[studentIndex].hallTicket,
        name: students[studentIndex].name,
        course: students[studentIndex].course,
        year: students[studentIndex].year,
        section: students[studentIndex].section,
        email: students[studentIndex].email,
        phone: students[studentIndex].phone,
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update profile",
    });
  }
});

// Get student notifications
router.get("/notifications/:hallTicket", verifyToken, (req, res) => {
  try {
    const { hallTicket } = req.params;

    const student = students.find(
      (s) => s.hallTicket === hallTicket.toUpperCase()
    );
    if (!student) {
      return res.status(404).json({
        success: false,
        message: "Student not found",
      });
    }

    // Generate notifications based on student data
    const notifications = [];

    // Overdue fee notifications
    const overdueFees = feeHeads.filter(
      (fee) => fee.dueAmount > 0 && new Date() > new Date(fee.dueDate)
    );

    overdueFees.forEach((fee) => {
      notifications.push({
        id: `overdue_${fee.id}`,
        type: "overdue",
        title: "Fee Overdue",
        message: `${fee.name} of ₹${fee.dueAmount} is overdue`,
        priority: "high",
        createdAt: new Date(),
        actionRequired: true,
      });
    });

    // Upcoming due date notifications
    const upcomingFees = feeHeads.filter((fee) => {
      const daysUntilDue = Math.ceil(
        (new Date(fee.dueDate) - new Date()) / (1000 * 60 * 60 * 24)
      );
      return fee.dueAmount > 0 && daysUntilDue <= 7 && daysUntilDue > 0;
    });

    upcomingFees.forEach((fee) => {
      const daysUntilDue = Math.ceil(
        (new Date(fee.dueDate) - new Date()) / (1000 * 60 * 60 * 24)
      );
      notifications.push({
        id: `upcoming_${fee.id}`,
        type: "reminder",
        title: "Fee Due Soon",
        message: `${fee.name} of ₹${fee.dueAmount} is due in ${daysUntilDue} days`,
        priority: "medium",
        createdAt: new Date(),
        actionRequired: false,
      });
    });

    // Sort by priority and date
    notifications.sort((a, b) => {
      const priorityOrder = { high: 3, medium: 2, low: 1 };
      if (priorityOrder[a.priority] !== priorityOrder[b.priority]) {
        return priorityOrder[b.priority] - priorityOrder[a.priority];
      }
      return new Date(b.createdAt) - new Date(a.createdAt);
    });

    res.json({
      success: true,
      notifications: notifications.slice(0, 10), // Return top 10 notifications
      unreadCount: notifications.filter((n) => n.priority === "high").length,
    });
  } catch (error) {
    console.error("Get notifications error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to get notifications",
    });
  }
});

module.exports = router;
