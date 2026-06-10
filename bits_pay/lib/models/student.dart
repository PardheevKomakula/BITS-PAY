class Student {
  final String hallTicket;
  final String name;
  final String course;
  final int year;
  final String section;
  final String email;
  final String phone;
  final double? totalOutstanding;
  final double? totalPaid;

  Student({
    required this.hallTicket,
    required this.name,
    required this.course,
    required this.year,
    required this.section,
    required this.email,
    required this.phone,
    this.totalOutstanding,
    this.totalPaid,
  });

  factory Student.fromJson(Map<String, dynamic> json) {
    // Handle Firebase data structure
    String yearStr = json['year'] ?? '1st Year';
    int yearInt = 1;
    
    if (yearStr.contains('1st')) {
      yearInt = 1;
    } else if (yearStr.contains('2nd')) yearInt = 2;
    else if (yearStr.contains('3rd')) yearInt = 3;
    else if (yearStr.contains('4th')) yearInt = 4;
    else if (yearStr.contains('Graduated')) yearInt = 5;
    
    return Student(
      hallTicket: json['hallTicket'] ?? '',
      name: json['name'] ?? json['fullName'] ?? '',
      course: json['course'] ?? json['branch'] ?? '',
      year: yearInt,
      section: json['section'] ?? '',
      email: json['email'] ?? '',
      phone: json['phone'] ?? '',
      totalOutstanding: (json['totalOutstanding'] ?? 0).toDouble(),
      totalPaid: (json['totalPaid'] ?? 0).toDouble(),
    );
  }

  Map<String, dynamic> toJson() {
    return {
      'hallTicket': hallTicket,
      'name': name,
      'course': course,
      'year': year,
      'section': section,
      'email': email,
      'phone': phone,
      'totalOutstanding': totalOutstanding,
      'totalPaid': totalPaid,
    };
  }
}
