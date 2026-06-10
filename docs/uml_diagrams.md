# BITS_PAY - UML Diagrams for College Project

**Professional diagrams for documentation and presentation**

---

## Ã°Å¸â€œÂ DIAGRAM 1: USE CASE DIAGRAM (Vertical Layout)

Shows all actors (users) and their interactions with the system in a top-to-bottom flow.

```mermaid
graph TD
    Student([Ã°Å¸â€˜Â¤ Student<br/>Primary Actor])
    Admin([Ã°Å¸â€˜Â¨Ã¢â‚¬ÂÃ°Å¸â€™Â¼ Admin<br/>Secondary Actor])
    
    Student --> UC1[UC1: Register Account]
    Student --> UC2[UC2: Login]
    Student --> UC3[UC3: View Fee Dues]
    Student --> UC4[UC4: Make Payment]
    Student --> UC5[UC5: View Payment<br/>History]
    Student --> UC6[UC6: Download Receipt]
    
    Admin --> UC2A[UC2: Login]
    Admin --> UC7[UC7: Manage Students]
    Admin --> UC8[UC8: View All Payments]
    Admin --> UC9[UC9: Generate Reports]
    
    UC1 -.->|<<includes>>| UC11[UC11: Send Email]
    UC4 -.->|<<includes>>| UC10[UC10: Verify Payment]
    
    UC10 --> Razorpay([Ã°Å¸â€™Â³ Razorpay<br/>Payment Gateway])
    UC11 --> EmailSystem([Ã°Å¸â€œÂ§ Email System<br/>SMTP Service])
    
    style Student fill:#4CAF50,stroke:#2E7D32,stroke-width:3px
    style Admin fill:#2196F3,stroke:#1565C0,stroke-width:3px
    style Razorpay fill:#9C27B0,stroke:#6A1B9A,stroke-width:2px
    style EmailSystem fill:#FF9800,stroke:#E65100,stroke-width:2px
    style UC1 fill:#E8F5E9
    style UC2 fill:#E8F5E9
    style UC2A fill:#E3F2FD
    style UC3 fill:#E8F5E9
    style UC4 fill:#E8F5E9
    style UC5 fill:#E8F5E9
    style UC6 fill:#E8F5E9
    style UC7 fill:#E3F2FD
    style UC8 fill:#E3F2FD
    style UC9 fill:#E3F2FD
    style UC10 fill:#FFF9C4
    style UC11 fill:#FFF9C4
```

---

## Ã°Å¸â€œâ€¹ USE CASE EXPLANATIONS (Simple Format)

### **ACTORS:**

**Ã°Å¸â€˜Â¤ Student (Primary Actor)**
> End-user of the Flutter mobile app who views pending fees, makes payments via Razorpay, and tracks payment history. Requires no technical knowledge - just basic smartphone usage.

**Ã°Å¸â€˜Â¨Ã¢â‚¬ÂÃ°Å¸â€™Â¼ Admin (Secondary Actor)**
> College staff using the React web dashboard to manage student fee records, monitor all payments in real-time, and generate financial reports. Requires basic computer literacy.

**Ã°Å¸â€™Â³ Razorpay (External System)**
> Third-party payment gateway integrated via REST API. Processes UPI/Card/Netbanking payments and generates cryptographic signatures for security verification. Communicates via HTTPS.

**Ã°Å¸â€œÂ§ Email System (External System)**
> Gmail SMTP service integrated via Nodemailer library. Sends OTP emails during registration, welcome emails, and password reset emails. Uses port 587.

---

### **STUDENT USE CASES:**

**UC1: Register Account**
> Student creates a new account by entering their Hall Ticket (which must exist in college database), name, and email. System sends a 6-digit OTP via email that expires in 10 minutes. After OTP verification, student creates a password (hashed with bcrypt), and the system auto-logs them in with a JWT token. **Includes UC11 (Send Email)** for OTP delivery.

**UC2: Login**
> Student (or Admin) enters Hall Ticket and Password. System validates credentials against Firebase, generates a 24-hour JWT token, and redirects to dashboard. After 5 failed attempts, account locks for 30 minutes to prevent brute-force attacks.

**UC3: View Fee Dues**
> Student views all pending fees with breakdown showing fee name (Tuition, Hostel, etc.), total amount, paid amount, due amount, and due date. System fetches data from Firebase in real-time. Overdue fees highlighted in red.

**UC4: Make Payment**
> Student selects fees to pay and enters amounts (minimum Ã¢â€šÂ¹100, cannot exceed due). System validates and creates Razorpay order. Razorpay payment UI opens where student selects UPI/Card/Netbanking. After payment, Razorpay returns a cryptographic signature which backend verifies (UC10). If signature matches, database updates and success screen shows. **Includes UC10 (Verify Payment)** for security.

**UC5: View Payment History**
> Student sees list of all past payments sorted by date (newest first), showing amount, fee allocation, status, and transaction ID. Can tap any payment to view detailed breakdown. Failed payments accessible via filter.

**UC6: Download Receipt**
> Student downloads PDF receipt containing college letterhead, student details, payment details, fee breakdown, and Razorpay transaction ID. File saved as `BITS_PAY_Receipt_[TransactionID].pdf` in Downloads folder.

---

### **ADMIN USE CASES:**

**UC7: Manage Students**
> Admin searches for student by Hall Ticket, views fee breakdown, and can edit fee amounts, add new fee heads (e.g., Library Fine), mark fees as waived (scholarships), or update due dates. All changes sync to Firebase immediately and reflect in student's app. Every change logged for audit trail.

**UC8: View All Payments**
> Admin monitors all payment transactions in a searchable, filterable table with date range, Hall Ticket search, amount range, and status filters. Can export filtered data as Excel. Real-time Firebase sync means payments appear instantly. Pagination shows max 1000 rows per page.

**UC9: Generate Reports**
> Admin selects date range (max 1 year), report type (Daily/Monthly/Custom), and fee heads to include. System aggregates payment data showing total revenue, fee-wise breakdown, branch-wise breakdown, and pending dues summary. Downloads as Excel or PDF.

---

### **SYSTEM USE CASES (Internal):**

**UC10: Verify Payment**
> Backend receives payment_id, order_id, and signature from Razorpay. Calculates expected signature using `HMAC_SHA256(order_id + "|" + payment_id, RAZORPAY_SECRET)` and compares with received signature. If match, updates Firebase (reduces due amount, saves payment record). If mismatch, logs as fraud attempt and rejects. This cryptographic check prevents payment forgery since RAZORPAY_SECRET is never sent to client.

**UC11: Send Email**
> System sends automated emails using Gmail SMTP and Nodemailer. Determines email type (OTP/Welcome/Reset), loads HTML template, populates with data (e.g., 6-digit OTP, student name), and sends. OTP emails valid for 10 minutes. If SMTP fails, retries 3 times. Registration continues even if email fails (user can request resend).

---

### **RELATIONSHIPS:**

**`<<includes>>` Relationships:**
- **UC1 Ã¢â€ â€™ UC11**: Registration always triggers OTP email send
- **UC4 Ã¢â€ â€™ UC10**: Payment always requires cryptographic signature verification

These are **mandatory** sub-processes that must succeed for the parent use case to complete.

**Actor Associations:**
- **Student** can perform: UC1, UC2, UC3, UC4, UC5, UC6
- **Admin** can perform: UC2, UC7, UC8, UC9  
- **Razorpay** participates in: UC10
- **Email System** participates in: UC11

**How to Explain:**
> "This use case diagram shows the functional requirements of BITS_PAY. The Student actor has six main features like registration, login, viewing dues, making payments, and downloading receipts. The Admin actor can manage students and generate reports. Notice the dotted arrows labeled 'includes' - these show mandatory sub-processes. For example, making a payment always includes payment verification with Razorpay's signature for security. External systems like Razorpay and Email are shown as secondary actors that our system depends on."

---

## Ã°Å¸â€œÂ DIAGRAM 2: CLASS DIAGRAM

Shows main classes, attributes, methods, and relationships.

```mermaid
classDiagram
    class Student {
        +hallTicket
        +name
        +email
        +branch
        +feeHeads[]
        +getTotalDue()
    }
    
    class FeeHead {
        +feeId
        +feeName
        +totalAmount
        +paidAmount
        +dueAmount
        +dueDate
    }
    
    class User {
        +userId
        +hallTicket
        +email
        +passwordHash
        +isVerified
        +validatePassword()
    }
    
    class Payment {
        +paymentId
        +orderId
        +amount
        +status
        +timestamp
        +feeAllocations[]
        +verifySignature()
    }
    
    class FeeAllocation {
        +feeId
        +feeName
        +amount
    }
    
    class RazorpayService {
        <<Service>>
        +createOrder()
        +verifySignature()
        +capturePayment()
    }
    
    class FirebaseService {
        <<Service>>
        +getStudent()
        +updateFees()
        +savePayment()
    }
    
    class AuthService {
        <<Service>>
        +sendOTP()
        +verifyOTP()
        +hashPassword()
        +generateJWT()
    }
    
    Student "1" -- "many" FeeHead
    Student "1" -- "1" User
    Student "1" -- "many" Payment
    Payment "1" -- "many" FeeAllocation
    Payment ..> RazorpayService
    Payment ..> FirebaseService
    User ..> AuthService
    
    style Student fill:#4CAF50,stroke:#2E7D32,stroke-width:4px,color:#fff,font-size:16px
    style FeeHead fill:#66BB6A,stroke:#388E3C,stroke-width:3px,font-size:16px
    style User fill:#81C784,stroke:#388E3C,stroke-width:3px,font-size:16px
    style Payment fill:#A5D6A7,stroke:#388E3C,stroke-width:3px,font-size:16px
    style FeeAllocation fill:#C8E6C9,stroke:#388E3C,stroke-width:2px,font-size:16px
    style RazorpayService fill:#9C27B0,stroke:#6A1B9A,stroke-width:4px,color:#fff,font-size:16px
    style FirebaseService fill:#FF9800,stroke:#E65100,stroke-width:4px,color:#fff,font-size:16px
    style AuthService fill:#2196F3,stroke:#1565C0,stroke-width:4px,color:#fff,font-size:16px
```

**How to Explain:**
> "This class diagram shows the complete object-oriented design. Green boxes are entity classes representing data. Student is the central entity with an array of FeeHeads. Each student registers as a User with hashed password. When making a Payment, it contains FeeAllocations showing fee breakdown. The colored service classes handle business logic: Purple RazorpayService for payment gateway, Orange FirebaseService for database, and Blue AuthService for authentication with JWT and bcrypt. Solid lines show 'has' relationships. Dotted arrows show 'uses' dependencies."

**Key Classes:**
- **Student** (Green) - Master data: hall ticket, name, email, branch, fee heads array
- **FeeHead** (Light Green) - Individual fee (Tuition Ã¢â€šÂ¹50K, Hostel Ã¢â€šÂ¹30K) with paid/due tracking
- **User** (Green) - Login account with bcrypt password hash, linked to student via hall ticket
- **Payment** (Light Green) - Transaction record with Razorpay signature for verification
- **FeeAllocation** (Lightest Green) - Breakdown of which fees were paid in each transaction
- **RazorpayService** (Purple) - Payment gateway: creates orders, verifies HMAC signatures
- **FirebaseService** (Orange) - Database operations: fetch students, update fees, save payments
- **AuthService** (Blue) - Security: OTP, password hashing (bcrypt), JWT token generation

**Relationships:**
- Student **1 -- many** FeeHead (one student has multiple fees)
- Student **1 -- 1** User (one login account per student)
- Student **1 -- many** Payment (one student makes multiple payments)
- Payment **1 -- many** FeeAllocation (one payment pays multiple fees)
- Payment **..>** RazorpayService (uses for signature verification)
- Payment **..>** FirebaseService (uses to save data)
- User **..>** AuthService (uses for authentication)

---

## Ã°Å¸â€œÂ DIAGRAM 3: SEQUENCE DIAGRAM - PAYMENT FLOW

Shows step-by-step interaction during payment process.

```mermaid
sequenceDiagram
    actor Student
    participant App as Mobile App<br/>(Flutter)
    participant Backend as Backend API<br/>(Node.js)
    participant Auth as AuthService
    participant Razorpay as Razorpay<br/>Gateway
    participant Firebase as Firebase DB
    participant Email as Email Service
    
    Note over Student,Email: PAYMENT FLOW
    
    Student->>App: Select fees<br/>Enter amounts
    App->>App: Validate amounts<br/>Calculate total
    
    alt Validation fails
        App-->>Student: Show error:<br/>"Amount exceeds due"
    else Validation passes
        Student->>App: Click "Pay Now"
        App->>Backend: POST /payments/create-order<br/>{hallTicket, feeAllocations}
        
        Backend->>Auth: Verify JWT token
        Auth-->>Backend: Token valid
        
        Backend->>Firebase: Get student data
        Firebase-->>Backend: Student + fee details
        
        Backend->>Backend: Validate fee amounts<br/>against due amounts
        
        Backend->>Razorpay: Create order<br/>{amount, currency, receipt}
        Razorpay-->>Backend: order_id
        
        Backend-->>App: {orderId, amount}
        
        App->>Razorpay: Open payment UI<br/>(orderId)
        
        Note over Student,Razorpay: Student selects payment method<br/>(UPI/Card/Netbanking)
        
        Student->>Razorpay: Complete payment
        
        alt Payment successful
            Razorpay->>Razorpay: Generate signature<br/>HMAC(orderId|paymentId, secret)
            Razorpay-->>App: {orderId, paymentId,<br/>signature}
            
            App->>App: Show loading:<br/>"Verifying payment..."
            
            App->>Backend: POST /payments/verify<br/>{orderId, paymentId, signature}
            
            Backend->>Backend: Calculate signature:<br/>HMAC(orderId|paymentId, secret)
            
            Backend->>Backend: Compare signatures
            
            alt Signature matches
                Backend->>Firebase: Update student record<br/>(reduce dueAmount)
                Firebase-->>Backend: Success
                
                Backend->>Firebase: Save payment record
                Firebase-->>Backend: Payment saved
                
                Backend-->>App: Ã¢Å“â€¦ Verification success
                
                App->>App: Navigate to<br/>Success Screen
                App-->>Student: Show: "Payment Successful!"<br/>+ transaction details
                
            else Signature mismatch
                Backend-->>App: Ã¢ÂÅ’ Verification failed
                App-->>Student: Show: "Payment verification failed"
            end
            
        else Payment failed
            Razorpay-->>App: {error, reason}
            App-->>Student: Show: "Payment failed"<br/>+ retry option
        end
    end
```

### **Sequence Flow Explained:**

**Phase 1: User Input & Validation (Client-side)**
1. Student selects fees and enters amounts
2. App validates against business rules (min Ã¢â€šÂ¹100, not exceeding due)
3. If invalid, show error and stop

**Phase 2: Order Creation (Server-side)**
4. App sends payment request to backend with JWT token
5. Backend verifies authentication
6. Backend fetches student data from Firebase
7. Backend re-validates amounts (security check)
8. Backend creates Razorpay order and gets order_id

**Phase 3: Payment Processing (External Gateway)**
9. App opens Razorpay UI with order_id
10. Student selects payment method and completes payment
11. Razorpay generates cryptographic signature

**Phase 4: Verification & Database Update (Server-side)**
12. App sends payment details + signature to backend
13. Backend recalculates signature independently
14. Backend compares signatures (critical security step)
15. If match: Update Firebase (reduce due, save payment record)
16. If mismatch: Reject as fraudulent

**Phase 5: User Feedback (Client-side)**
17. App shows success/failure screen based on verification result

---

## Ã°Å¸â€œÂ BONUS: SEQUENCE DIAGRAM - REGISTRATION FLOW

```mermaid
sequenceDiagram
    actor Student
    participant App as Mobile App
    participant Backend as Backend API
    participant Firebase as Firebase DB
    participant Email as Email Service
    
    Note over Student,Email: REGISTRATION FLOW
    
    Student->>App: Enter hall ticket,<br/>name, email
    App->>Backend: POST /auth/register/send-otp<br/>{hallTicket, name, email}
    
    Backend->>Firebase: Check if hallTicket exists<br/>in students collection
    
    alt Hall ticket not found
        Firebase-->>Backend: Not found
        Backend-->>App: Ã¢ÂÅ’ Invalid hall ticket
        App-->>Student: "Hall ticket not in records"
    else Hall ticket found
        Firebase-->>Backend: Student data
        
        Backend->>Backend: Generate 6-digit OTP<br/>(e.g., 482916)
        Backend->>Backend: Hash OTP with bcrypt<br/>Store in memory (10 min)
        
        Backend->>Email: Send OTP email<br/>{to: email, otp: 482916}
        Email-->>Student: OTP received
        
        Backend-->>App: {requestId, expiresIn: 600}
        App-->>Student: "OTP sent to email"
        
        Student->>App: Enter OTP
        App->>Backend: POST /auth/register/verify-otp<br/>{requestId, otp}
        
        Backend->>Backend: Compare hashed OTP
        
        alt OTP matches
            Backend-->>App: Ã¢Å“â€¦ OTP verified
            App->>App: Show password<br/>creation screen
            
            Student->>App: Create password
            App->>Backend: POST /auth/register/complete<br/>{hallTicket, email, password}
            
            Backend->>Backend: Hash password<br/>bcrypt
            Backend->>Firebase: Create user account<br/>{hallTicket, email, hashedPassword}
            Firebase-->>Backend: User created
            
            Backend->>Backend: Generate JWT token
            Backend-->>App: {token, user}
            
            App->>App: Save token<br/>Auto-login
            App-->>Student: "Registration successful!"<br/>Navigate to dashboard
            
        else OTP wrong
            Backend-->>App: Ã¢ÂÅ’ Invalid OTP<br/>(2 attempts left)
            App-->>Student: "Incorrect OTP"
        end
    end
```

---

## Ã°Å¸Å½Â¨ HOW TO USE THESE UML DIAGRAMS:

### **For Documentation:**
1. Add to project report/documentation
2. Include in technical specification document
3. Show system design in presentations

### **For Presentation:**
1. **Use Case Diagram** Ã¢â€ â€™ Slide explaining "Who uses the system and how"
2. **Class Diagram** Ã¢â€ â€™ Slide showing "System architecture and data model"
3. **Sequence Diagram** Ã¢â€ â€™ Slide demonstrating "How payment works step-by-step"

### **Viewing Options:**

**Option 1: VS Code Preview**
- Open this file in VS Code
- Press `Ctrl + Shift + V`
- Diagrams render automatically

**Option 2: Mermaid.live**
- Go to https://mermaid.live/
- Copy diagram code (without ` ```mermaid ` markers)
- Download as PNG/SVG for PowerPoint

**Option 3: PlantUML** (if professor requires standard UML)
- I can convert these to PlantUML format if needed

---

## Ã°Å¸â€œÂ DIAGRAM EXPLANATIONS FOR PROFESSOR:

### **Use Case Diagram:**
> "This shows the two main actors in our system: Students who use the mobile app, and Admins who use the web dashboard. The diagram illustrates all possible interactions, with relationships showing that 'Make Payment' includes 'Verify Payment', and 'Register Account' includes 'Send Email'. External systems like Razorpay and Email Service are shown as secondary actors."

### **Class Diagram:**
> "This represents the object-oriented design of our system. The Student class is the central entity with a one-to-many relationship with FeeHead (a student has multiple fees). Each Student registers as a User (one-to-one) for login purposes. The service classes like RazorpayService and AuthService contain business logic methods. The dependency relationships show which services are used by which entities."

### **Sequence Diagram:**
> "This shows the time-ordered sequence of interactions during a payment. Notice the critical security step where the backend independently recalculates the Razorpay signature and compares it. This sequence diagram also shows error handling with 'alt' blocks for different scenarios: validation failure, payment failure, and signature mismatch. This demonstrates defensive programming practices."

---

## Ã¢Å“â€¦ TECHNICAL DETAILS FOR ADVANCED QUESTIONS:

**If professor asks about relationships:**
- **Association** (solid line): "has" relationship (Student has FeeHeads)
- **Dependency** (dotted arrow): "uses" relationship (Payment uses RazorpayService)
- **Include** (dotted arrow in use case): Mandatory sub-functionality

**If professor asks about design patterns:**
- **Service Pattern**: Separate service classes (RazorpayService, AuthService)
- **Repository Pattern**: FirebaseService acts as data access layer
- **Singleton Pattern**: NetworkConfig maintains single instance with cached data

**If professor asks about sequence diagram notation:**
- **Solid arrow** (->): Synchronous call (waits for response)
- **Dotted arrow** (-->): Return message
- **Alt block**: Alternative paths (if-else logic)
- **Note**: Comments explaining complex steps

---

## Ã°Å¸Å½Â¯ QUICK REFERENCE:

| Diagram Type | Purpose | Shows |
|--------------|---------|-------|
| **Use Case** | Functional requirements | Who uses what features |
| **Class** | System structure | Objects and relationships |
| **Sequence** | Runtime behavior | Step-by-step interactions |

All three diagrams are **essential for complete system documentation** in college projects!

---

**Created for BITS_PAY Project**  
**Compatible with**: Mermaid.live, VS Code, PlantUML (conversion available)

---

## ðŸ“ DIAGRAM 4: ACTIVITY DIAGRAM â€” FEE PAYMENT FLOW

```mermaid
flowchart TD

    S(["â— START"])
    S --> A["Student opens Pay Now Screen"]
    A --> B["Firebase loads pending Fee Dues"]
    B --> C{Any fees\npending?}
    C -- No --> C1(["âœ… No Pending Fees"])
    C -- Yes --> D["Student selects fee & enters amount"]
    D --> E{Amount valid?\nâ‰¥â‚¹100 & â‰¤ Due}
    E -- No --> E1(["âŒ Show validation error"])
    E1 --> D
    E -- Yes --> F["Student taps PAY NOW"]
    F --> G["Backend verifies JWT &\ncreates Razorpay Order"]
    G --> H["Razorpay Payment UI opens\nUPI / Card / Netbanking"]
    H --> I{Payment\nSuccessful?}
    I -- No --> I1(["âŒ Payment Failed"])
    I -- Yes --> J["Backend verifies\nHMAC Signature"]
    J --> K{Signature\nMatch?}
    K -- No --> K1(["ðŸš¨ Fraud Detected\nPayment Rejected"])
    K -- Yes --> L["Firebase updated:\nDue reduced + Record saved"]
    L --> M(["âœ… Success Screen\n+ PDF Receipt"])
    M --> E2(["â— END"])
    C1 --> E2
    I1 --> E2
    K1 --> E2

    style S  fill:#1B5E20,color:#fff,stroke:#1B5E20
    style E2 fill:#B71C1C,color:#fff,stroke:#B71C1C

    style C  fill:#F9A825,stroke:#F57F17,color:#000
    style E  fill:#F9A825,stroke:#F57F17,color:#000
    style I  fill:#F9A825,stroke:#F57F17,color:#000
    style K  fill:#F9A825,stroke:#F57F17,color:#000

    style C1 fill:#C8E6C9,stroke:#388E3C,color:#1B5E20
    style E1 fill:#FFCDD2,stroke:#C62828,color:#B71C1C
    style I1 fill:#FFCDD2,stroke:#C62828,color:#B71C1C
    style K1 fill:#EF5350,stroke:#B71C1C,color:#fff
    style M  fill:#C8E6C9,stroke:#388E3C,color:#1B5E20
```

**Key Steps:**
1. App loads dues from Firebase
2. Student selects fee & enters amount (validated client-side)
3. Backend verifies JWT token & creates Razorpay order
4. Student pays via UPI / Card / Netbanking
5. Backend verifies HMAC signature (fraud prevention)
6. Firebase updated â†’ Receipt generated â†’ Success shown
