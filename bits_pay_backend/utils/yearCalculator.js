// Year Calculator Utility for BITS Pay
// Calculates current academic year based on hall ticket number

/**
 * Calculate current academic year based on hall ticket
 * @param {string} hallTicket - Hall ticket number (e.g., "23C31A05A3")
 * @returns {string} - Formatted year (e.g., "3rd Year")
 */
function calculateCurrentYear(hallTicket) {
  if (!hallTicket || hallTicket.length < 2) {
    return "1st Year"; // Default fallback
  }

  const admissionYear = parseInt(hallTicket.substring(0, 2));
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear() % 100; // Get last 2 digits of year
  const currentMonth = currentDate.getMonth() + 1; // 1-12
  
  // Academic year starts in September (month 9)
  // If current month is before September, we're still in the previous academic year
  let academicYear = currentYear;
  if (currentMonth < 9) {
    academicYear = currentYear - 1;
  }
  
  // Calculate year in course
  let yearInCourse = academicYear - admissionYear + 1;
  
  // Ensure valid range (1-4 for B.Tech)
  if (yearInCourse < 1) yearInCourse = 1;
  if (yearInCourse > 4) yearInCourse = 4;

  // Return formatted year
  if (yearInCourse === 1) return "1st Year";
  if (yearInCourse === 2) return "2nd Year";
  if (yearInCourse === 3) return "3rd Year";
  if (yearInCourse === 4) return "4th Year";
  return `${yearInCourse}th Year`;
}

/**
 * Get year number only (for calculations)
 * @param {string} hallTicket - Hall ticket number
 * @returns {number} - Year number (1-4)
 */
function getYearNumber(hallTicket) {
  if (!hallTicket || hallTicket.length < 2) {
    return 1; // Default fallback
  }

  const admissionYear = parseInt(hallTicket.substring(0, 2));
  const currentDate = new Date();
  const currentYear = currentDate.getFullYear() % 100;
  const currentMonth = currentDate.getMonth() + 1;
  
  let academicYear = currentYear;
  if (currentMonth < 9) {
    academicYear = currentYear - 1;
  }
  
  let yearInCourse = academicYear - admissionYear + 1;
  
  if (yearInCourse < 1) yearInCourse = 1;
  if (yearInCourse > 4) yearInCourse = 4;
  
  return yearInCourse;
}

/**
 * Test the year calculation with examples
 */
function testYearCalculation() {
  console.log("🧪 Testing Year Calculation Logic");
  console.log("Current Date:", new Date().toISOString().split('T')[0]);
  console.log("Current Month:", new Date().getMonth() + 1);
  
  const testCases = [
    { hallTicket: "23C31A05A3", expected: "3rd Year" },
    { hallTicket: "22C31A05A3", expected: "4th Year" },
    { hallTicket: "24C31A05A3", expected: "2nd Year" },
    { hallTicket: "25C31A05A3", expected: "1st Year" },
  ];
  
  testCases.forEach(test => {
    const result = calculateCurrentYear(test.hallTicket);
    const status = result === test.expected ? "✅" : "❌";
    console.log(`${status} ${test.hallTicket} -> ${result} (expected: ${test.expected})`);
  });
}

module.exports = {
  calculateCurrentYear,
  getYearNumber,
  testYearCalculation
};