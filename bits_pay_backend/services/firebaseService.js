// Firebase Service for BITS PAY
const { db, admin } = require("../config/firebase");

class FirebaseService {
  constructor() {
    this.db = db;
    this.admin = admin;
  }

  // ===========================================
  // STUDENT OPERATIONS
  // ===========================================

  /**
   * Get student by Hall Ticket
   * @param {string} hallTicket - Student's Hall Ticket
   * @returns {Promise<Object|null>} - Student data or null
   */
  async getStudentByHallTicket(hallTicket) {
    try {
      console.log(`🔍 [Firebase] Searching for student: ${hallTicket}`);

      const studentsRef = this.db.collection("students");
      const snapshot = await studentsRef
        .where("hallTicket", "==", hallTicket.toUpperCase())
        .get();

      if (snapshot.empty) {
        console.log(`❌ [Firebase] Student not found: ${hallTicket}`);
        return null;
      }

      const studentDoc = snapshot.docs[0];
      const studentData = { id: studentDoc.id, ...studentDoc.data() };

      console.log(
        `✅ [Firebase] Student found: ${studentData.fullName || studentData.name
        }`
      );
      return studentData;
    } catch (error) {
      console.error(
        `❌ [Firebase] Error getting student ${hallTicket}:`,
        error
      );
      // Return null instead of throwing error to allow graceful fallback
      return null;
    }
  }

  /**
   * Get all students
   * @returns {Promise<Array>} - Array of all students
   */
  async getAllStudents() {
    try {
      console.log("🔍 [Firebase] Fetching all students...");

      const studentsRef = this.db.collection("students");
      const snapshot = await studentsRef.get();

      const students = [];
      snapshot.forEach((doc) => {
        students.push({ id: doc.id, ...doc.data() });
      });

      console.log(`✅ [Firebase] Found ${students.length} students`);
      return students;
    } catch (error) {
      console.error("❌ [Firebase] Error getting all students:", error);
      throw error;
    }
  }

  /**
   * Add student to Firebase
   * @param {Object} studentData - Student data
   * @returns {Promise<string>} - Document ID
   */
  async addStudent(studentData) {
    try {
      console.log(`📝 [Firebase] Adding student: ${studentData.hallTicket}`);

      const studentsRef = this.db.collection("students");
      const docRef = await studentsRef.add({
        ...studentData,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`✅ [Firebase] Student added with ID: ${docRef.id}`);
      return docRef.id;
    } catch (error) {
      console.error(`❌ [Firebase] Error adding student:`, error);
      throw error;
    }
  }

  // ===========================================
  // FEE OPERATIONS
  // ===========================================

  /**
   * Get fees for a student
   * @param {string} studentId - Student's Firebase ID
   * @returns {Promise<Array>} - Array of fee heads
   */
  async getStudentFees(hallTicket) {
    try {
      console.log(`🔍 [Firebase] Getting fees for student: ${hallTicket}`);

      const feesRef = this.db.collection("feeHeads");
      // Try both studentId and hallTicket fields
      let snapshot = await feesRef.where("studentId", "==", hallTicket).get();

      if (snapshot.empty) {
        console.log(
          `🔍 [Firebase] No fees found with studentId, trying hallTicket field...`
        );
        snapshot = await feesRef.where("hallTicket", "==", hallTicket).get();
      }

      const fees = [];
      snapshot.forEach((doc) => {
        const feeData = doc.data();
        // Normalize the fee data structure
        const totalAmount =
          parseFloat(feeData.totalAmount) ||
          parseFloat(feeData.total) ||
          parseFloat(feeData.paid || 0) + parseFloat(feeData.due || 0);
        const paidAmount = parseFloat(feeData.paid) || 0;
        const dueAmount = parseFloat(feeData.due) || 0;

        fees.push({
          id: doc.id,
          ...feeData,
          totalAmount,
          paidAmount: paidAmount,
          dueAmount: dueAmount,
          // Ensure minimum payment is set
          minPayment:
            parseFloat(feeData.minPayment) || Math.min(1000, dueAmount),
        });
      });

      console.log(
        `✅ [Firebase] Found ${fees.length} fee heads for student ${hallTicket}`
      );
      return fees;
    } catch (error) {
      console.error(`❌ [Firebase] Error getting student fees:`, error);
      // Return empty array instead of throwing error
      return [];
    }
  }

  /**
   * Add fee head for a student
   * @param {Object} feeData - Fee data
   * @returns {Promise<string>} - Document ID
   */
  async addFeeHead(feeData) {
    try {
      console.log(
        `📝 [Firebase] Adding fee head: ${feeData.name} for student: ${feeData.studentId}`
      );

      const feesRef = this.db.collection("feeHeads");
      const docRef = await feesRef.add({
        ...feeData,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`✅ [Firebase] Fee head added with ID: ${docRef.id}`);
      return docRef.id;
    } catch (error) {
      console.error(`❌ [Firebase] Error adding fee head:`, error);
      throw error;
    }
  }

  // ===========================================
  // USER OPERATIONS
  // ===========================================

  /**
   * Get user by Hall Ticket
   * @param {string} hallTicket - User's Hall Ticket
   * @returns {Promise<Object|null>} - User data or null
   */
  async getUserByHallTicket(hallTicket) {
    try {
      console.log(`🔍 [Firebase] Searching for user: ${hallTicket}`);

      const usersRef = this.db.collection("users");
      const snapshot = await usersRef
        .where("hallTicket", "==", hallTicket.toUpperCase())
        .get();

      if (snapshot.empty) {
        console.log(`❌ [Firebase] User not found: ${hallTicket}`);
        return null;
      }

      const userDoc = snapshot.docs[0];
      const userData = { id: userDoc.id, ...userDoc.data() };

      console.log(`✅ [Firebase] User found: ${userData.fullName}`);
      return userData;
    } catch (error) {
      console.error(`❌ [Firebase] Error getting user ${hallTicket}:`, error);
      throw error;
    }
  }

  /**
   * Add user to Firebase
   * @param {Object} userData - User data
   * @returns {Promise<string>} - Document ID
   * 
   */
  async addUser(userData) {
    try {
      console.log(`📝 [Firebase] Adding user: ${userData.hallTicket}`);

      const usersRef = this.db.collection("users");
      const docRef = await usersRef.add({
        ...userData,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`✅ [Firebase] User added with ID: ${docRef.id}`);
      return docRef.id;
    } catch (error) {
      console.error(`❌ [Firebase] Error adding user:`, error);
      throw error;
    }
  }

  // ===========================================
  // BULK OPERATIONS
  // ===========================================

  /**
   * Add multiple students in batch
   * @param {Array} students - Array of student data
   * @returns {Promise<Array>} - Array of document IDs
   */
  async addStudentsBatch(students) {
    try {
      console.log(
        `📝 [Firebase] Adding ${students.length} students in batch...`
      );

      const batch = this.db.batch();
      const studentsRef = this.db.collection("students");
      const docIds = [];

      students.forEach((student) => {
        const docRef = studentsRef.doc();
        docIds.push(docRef.id);
        batch.set(docRef, {
          ...student,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      });

      await batch.commit();
      console.log(
        `✅ [Firebase] Successfully added ${students.length} students`
      );
      return docIds;
    } catch (error) {
      console.error(`❌ [Firebase] Error adding students batch:`, error);
      throw error;
    }
  }

  /**
   * Add multiple fee heads in batch
   * @param {Array} fees - Array of fee data
   * @returns {Promise<Array>} - Array of document IDs
   */
  async addFeesBatch(fees) {
    try {
      console.log(`📝 [Firebase] Adding ${fees.length} fee heads in batch...`);

      const batch = this.db.batch();
      const feesRef = this.db.collection("feeHeads");
      const docIds = [];

      fees.forEach((fee) => {
        const docRef = feesRef.doc();
        docIds.push(docRef.id);
        batch.set(docRef, {
          ...fee,
          createdAt: admin.firestore.FieldValue.serverTimestamp(),
          updatedAt: admin.firestore.FieldValue.serverTimestamp(),
        });
      });

      await batch.commit();
      console.log(`✅ [Firebase] Successfully added ${fees.length} fee heads`);
      return docIds;
    } catch (error) {
      console.error(`❌ [Firebase] Error addi
        ng fees batch:`, error);
      throw error;
    }
  }

  // ===========================================
  // HEALTH CHECK
  // ===========================================

  /**
   * Test Firebase connection
   * @returns {Promise<Object>} - Connection status
   */
  async testConnection() {
    try {
      console.log("🧪 [Firebase] Testing Firebase connection...");

      // Test Firestore connection
      const testRef = this.db.collection("test");
      await testRef.doc("connection-test").set({
        timestamp: admin.firestore.FieldValue.serverTimestamp(),
        message: "Firebase connection test",
      });

      // Clean up test document
      await testRef.doc("connection-test").delete();

      console.log("✅ [Firebase] Firebase connection test successful");
      return {
        success: true,
        message: "Firebase connection successful",
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error("❌ [Firebase] Firebase connection test failed:", error);
      return {
        success: false,
        message: "Firebase connection failed",
        error: error.message,
      };
    }
  }
  /**
   * Update fee payment - reduce due amount and increase paid amount
   * @param {string} hallTicket - Student's Hall Ticket
   * @param {string} feeHeadId - Fee head ID
   * @param {number} paymentAmount - Amount paid
   * @returns {Promise<boolean>} - Success status
   */
  async updateFeePayment(hallTicket, feeHeadId, paymentAmount) {
    try {
      console.log(
        `💰 [Firebase] Updating fee payment: ${hallTicket}, ${feeHeadId}, ₹${paymentAmount}`
      );

      const feesRef = this.db.collection("feeHeads");
      // Get the specific document by ID and check if it belongs to the student
      const feeDoc = await feesRef.doc(feeHeadId).get();

      if (!feeDoc.exists) {
        console.log(`❌ [Firebase] Fee head document not found: ${feeHeadId}`);
        return false;
      }

      const feeData = feeDoc.data();
      if (
        feeData.studentId !== hallTicket &&
        feeData.hallTicket !== hallTicket
      ) {
        console.log(
          `❌ [Firebase] Fee head ${feeHeadId} does not belong to student ${hallTicket}`
        );
        return false;
      }

      const currentData = feeData;

      const newPaidAmount = (currentData.paid || 0) + paymentAmount;
      const newDueAmount = Math.max(0, (currentData.due || 0) - paymentAmount);

      await feeDoc.ref.update({
        paid: newPaidAmount,
        due: newDueAmount,
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(
        `✅ [Firebase] Fee payment updated: ${currentData.name} - Paid: ₹${newPaidAmount}, Due: ₹${newDueAmount}`
      );
      return true;
    } catch (error) {
      console.error(`❌ [Firebase] Error updating fee payment:`, error);
      throw error;
    }
  }

  // ===========================================
  // TRANSACTION OPERATIONS
  // ===========================================

  /**
   * Save completed transaction to Firebase
   * @param {Object} transactionData - Transaction data to save
   * @returns {Promise<string>} - Document ID
   */
  async saveTransaction(transactionData) {
    try {
      console.log(
        `💾 [Firebase] Saving transaction: ${transactionData.paymentId}`
      );

      const transactionsRef = this.db.collection("transactions");
      const docRef = await transactionsRef.add({
        ...transactionData,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        updatedAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      console.log(`✅ [Firebase] Transaction saved with ID: ${docRef.id}`);
      return docRef.id;
    } catch (error) {
      console.error(`❌ [Firebase] Error saving transaction:`, error);
      throw error;
    }
  }

  /**
   * Get transactions for a specific student with pagination and optimization
   * @param {string} hallTicket - Student's hall ticket
   * @param {Object} options - Query options
   * @returns {Promise<Object>} - Paginated transactions with metadata
   */
  async getTransactionsByHallTicket(hallTicket, options = {}) {
    try {
      const {
        page = 1,
        limit = 10,
        status = 'all',
        startDate = null,
        endDate = null
      } = options;

      console.log(`🔍 [Firebase] Getting transactions for: ${hallTicket}`, {
        page, limit, status, startDate, endDate
      });

      let query = this.db.collection("transactions")
        .where("hallTicket", "==", hallTicket);

      // Add status filter if specified
      if (status !== 'all') {
        query = query.where("status", "==", status);
      }

      // Add date range filter if specified
      if (startDate) {
        query = query.where("createdAt", ">=", new Date(startDate));
      }
      if (endDate) {
        query = query.where("createdAt", "<=", new Date(endDate));
      }

      // 🚨 FIX: Fetch ALL documents first, then sort/paginate in memory
      // This avoids the need for a Firestore Composite Index which causes errors
      const snapshot = await query.get();

      if (snapshot.empty) {
        console.log(`📭 [Firebase] No transactions found for: ${hallTicket}`);
        return {
          transactions: [],
          pagination: {
            currentPage: page,
            totalPages: 0,
            totalTransactions: 0,
            hasNextPage: false,
            hasPrevPage: false,
            limit
          }
        };
      }

      // Process all transactions
      let allTransactions = snapshot.docs.map(doc => {
        const docData = doc.data();
        return {
          id: doc.id,
          ...docData,
          createdAt: this._convertFirebaseDate(docData.createdAt),
          updatedAt: this._convertFirebaseDate(docData.updatedAt),
          completedAt: this._convertFirebaseDate(docData.completedAt),
          failedAt: this._convertFirebaseDate(docData.failedAt),
        };
      });

      // Sort by createdAt desc (newest first)
      allTransactions.sort((a, b) => {
        const dateA = a.createdAt ? new Date(a.createdAt) : new Date(0);
        const dateB = b.createdAt ? new Date(b.createdAt) : new Date(0);
        return dateB - dateA;
      });

      // Calculate pagination
      const totalCount = allTransactions.length;
      const totalPages = Math.ceil(totalCount / limit);
      const startIndex = (page - 1) * limit;
      const endIndex = startIndex + limit;

      // Slice for current page
      const transactions = allTransactions.slice(startIndex, endIndex);

      console.log(
        `✅ [Firebase] Found ${transactions.length} transactions for: ${hallTicket} (page ${page}/${totalPages})`
      );

      return {
        transactions,
        pagination: {
          currentPage: page,
          totalPages,
          totalTransactions: totalCount,
          hasNextPage: page < totalPages,
          hasPrevPage: page > 1,
          limit
        }
      };
    } catch (error) {
      console.error(`❌ [Firebase] Error getting transactions:`, error);
      throw error;
    }
  }

  /**
   * Optimized date conversion helper
   * @private
   */
  _convertFirebaseDate(firebaseDate) {
    if (!firebaseDate) return null;

    if (firebaseDate.toDate) {
      return firebaseDate.toDate();
    }

    if (typeof firebaseDate === 'string') {
      return new Date(firebaseDate);
    }

    if (firebaseDate._seconds) {
      return new Date(firebaseDate._seconds * 1000);
    }

    return firebaseDate instanceof Date ? firebaseDate : null;
  }

  /**
   * Get transaction by payment ID
   * @param {string} paymentId - Payment ID
   * @returns {Promise<Object|null>} - Transaction data or null
   */
  async getTransactionByPaymentId(paymentId) {
    try {
      console.log(
        `🔍 [Firebase] Getting transaction by payment ID: ${paymentId}`
      );

      const transactionsRef = this.db.collection("transactions");
      const snapshot = await transactionsRef
        .where("paymentId", "==", paymentId)
        .limit(1)
        .get();

      if (snapshot.empty) {
        console.log(
          `📭 [Firebase] No transaction found for payment ID: ${paymentId}`
        );
        return null;
      }

      const doc = snapshot.docs[0];
      const transaction = {
        id: doc.id,
        ...doc.data(),
        createdAt: doc.data().createdAt?.toDate(),
        updatedAt: doc.data().updatedAt?.toDate(),
        completedAt: doc.data().completedAt
          ? new Date(doc.data().completedAt)
          : null,
      };

      console.log(`✅ [Firebase] Found transaction: ${paymentId}`);
      return transaction;
    } catch (error) {
      console.error(
        `❌ [Firebase] Error getting transaction by payment ID:`,
        error
      );
      throw error;
    }
  }

  /**
   * Get fee heads for a specific student (for name resolution in history)
   * @param {string} hallTicket - Student's hall ticket
   * @returns {Promise<Array>} - Array of fee heads
   */
  async getFeeHeadsByHallTicket(hallTicket) {
    try {
      console.log(`🔍 [Firebase] Getting fee heads for: ${hallTicket}`);

      const feeHeadsRef = this.db.collection("feeHeads");
      const snapshot = await feeHeadsRef
        .where("hallTicket", "==", hallTicket)
        .get();

      if (snapshot.empty) {
        console.log(`📭 [Firebase] No fee heads found for: ${hallTicket}`);
        return [];
      }

      const feeHeads = [];
      snapshot.forEach((doc) => {
        feeHeads.push({
          id: doc.id,
          ...doc.data(),
        });
      });

      console.log(
        `✅ [Firebase] Found ${feeHeads.length} fee heads for: ${hallTicket}`
      );
      return feeHeads;
    } catch (error) {
      console.error(`❌ [Firebase] Error getting fee heads:`, error);
      // Don't throw error, just return empty array to prevent history from failing
      console.log(`⚠️ [Firebase] Returning empty fee heads array due to error`);
      return [];
    }
  }
}

module.exports = new FirebaseService();
