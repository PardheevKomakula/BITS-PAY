# BITS_PAY - Architecture Diagrams for Presentation
**Visual Flowcharts to Show Professor**

---

## 📐 DIAGRAM 1: SYSTEM ARCHITECTURE OVERVIEW

```mermaid
graph TB
    subgraph "Student's Phone"
        A[Flutter Mobile App<br/>Dart Language]
    end
    
    subgraph "Your Laptop - Backend Server"
        B[Node.js Express API<br/>Port 3000]
        C[Email Service<br/>Nodemailer]
        D[UDP Discovery<br/>Network Broadcast]
    end
    
    subgraph "Cloud Services"
        E[Firebase Firestore<br/>Database]
        F[Razorpay<br/>Payment Gateway]
    end
    
    subgraph "College Admin PC"
        G[React Admin Dashboard<br/>Port 3001]
    end
    
    A -->|"HTTP API Calls<br/>(Login, Get Fees, Pay)"| B
    B --> |"Store/Fetch Data"| E
    B --> |"Send OTP Emails"| C
    B --> |"Create Order,<br/>Verify Payment"| F
    A --> |"Razorpay UI opens<br/>for payment"| F
    F --> |"Payment Success<br/>Callback"| A
    G --> |"Admin APIs<br/>(View Payments)"| B
    D -.->|"Responds to<br/>server discovery"| A
    
    style A fill:#4CAF50
    style B fill:#2196F3
    style E fill:#FF9800
    style F fill:#9C27B0
    style G fill:#FF5722
```

**How to Explain:**
> "This diagram shows how all components connect. The green box is the student's mobile app. Blue is my backend server running on my laptop. Orange is Firebase cloud database. Purple is Razorpay payment gateway. And red is the admin web dashboard. Arrows show data flow—for example, when a student logs in, the app sends credentials to the backend, which checks Firebase database."

---

## 📐 DIAGRAM 2: PAYMENT FLOW (Most Important!)

```mermaid
sequenceDiagram
    participant Student as 📱 Student App
    participant Backend as 🔙 Node.js Server
    participant Razorpay as 💳 Razorpay
    participant Firebase as 🗄️ Firebase DB
    
    Student->>Backend: 1. Click "Pay Now"<br/>Send fee selection
    Backend->>Razorpay: 2. Create order<br/>(amount, student details)
    Razorpay-->>Backend: 3. Return order_id
    Backend-->>Student: 4. Send order_id
    
    Student->>Razorpay: 5. Open Razorpay UI<br/>(with order_id)
    Note over Student,Razorpay: Student selects UPI/Card<br/>and completes payment
    Razorpay-->>Student: 6. Payment Success<br/>(payment_id, signature)
    
    Student->>Backend: 7. Verify Payment<br/>(order_id, payment_id, signature)
    Backend->>Backend: 8. Calculate HMAC signature<br/>Check if matches
    
    alt Signature Valid
        Backend->>Firebase: 9a. Update student record<br/>(reduce due amount)
        Backend->>Firebase: 9b. Save payment record
        Backend-->>Student: 10. ✅ Verification Success
        Student->>Student: Show Success Screen
    else Signature Invalid
        Backend-->>Student: 10. ❌ Verification Failed
        Student->>Student: Show Error Screen
    end
```

**How to Explain:**
> "This sequence diagram shows the payment flow step-by-step. First, student clicks Pay Now and app sends fee selection to backend. Backend creates a Razorpay order and gets an order_id. Razorpay's UI opens for payment. After student pays, Razorpay sends back a payment_id and digital signature. The critical part is step 8—backend recalculates the signature using HMAC encryption. If it matches, payment is authentic and database is updated. This prevents fraud."

---

## 📐 DIAGRAM 3: AUTHENTICATION FLOW (JWT)

```mermaid
flowchart LR
    A[Student enters<br/>Hall Ticket + Password] --> B{Backend checks<br/>Database}
    B -->|Correct| C[Generate JWT Token<br/>Sign with secret key]
    B -->|Wrong| D[Return Error<br/>Invalid Credentials]
    C --> E[Send token to App]
    E --> F[App stores token<br/>in SharedPreferences]
    F --> G[Future API requests<br/>include token in header]
    G --> H{Backend verifies<br/>token signature}
    H -->|Valid| I[Process request<br/>Return data]
    H -->|Invalid/Expired| J[Return 401<br/>Unauthorized]
    J --> K[App redirects<br/>to Login Screen]
    
    style C fill:#4CAF50
    style H fill:#FF9800
    style J fill:#F44336
```

**How to Explain:**
> "When a student logs in, the backend checks if password is correct. If yes, it creates a JWT token—think of it like a digital movie ticket. This token is signed with a secret key only the backend knows. The app saves this token and includes it in every future request. The backend verifies the signature each time. If valid, it processes the request. If invalid or expired after 24 hours, it returns Unauthorized and app redirects to login."

---

## 📐 DIAGRAM 4: NETWORK DISCOVERY FLOW

```mermaid
flowchart TD
    A[App Starts] --> B{Check cached IP<br/>for this network?}
    B -->|Found| C[Try cached IP]
    B -->|Not found| D[Start UDP Broadcast]
    
    C -->|Success| Z[Connected! ✅]
    C -->|Failed| D
    
    D --> E[Send broadcast:<br/>"Where's the server?"]
    D --> F[Wait 1 second<br/>for UDP response]
    F -->|Response received| G[Extract server IP<br/>from response]
    F -->|Timeout| H{Check device IP<br/>subnet pattern}
    
    G --> Z
    
    H -->|192.168.43.x<br/>or 172.20.10.x| I[HOTSPOT MODE<br/>Scan .1-.50, .100-.254]
    H -->|Other subnet| J[WIFI MODE<br/>Scan common IPs]
    
    I --> K[Test 200+ IPs<br/>IN PARALLEL]
    J --> L[Test 10 IPs<br/>in priority order]
    
    K -->|First success| Z
    L -->|First success| Z
    K -->|All fail| M[Show error:<br/>Server not found]
    L -->|All fail| M
    
    style Z fill:#4CAF50
    style I fill:#FF9800
    style M fill:#F44336
```

**How to Explain:**
> "The network discovery has three layers. First, check if we've connected to this network before—if yes, try that IP. Second, send a UDP broadcast asking 'Where's the server?' and wait for response. Third, if that fails, detect if we're on a mobile hotspot by checking the IP subnet pattern. If hotspot detected, scan 200+ IPs. If normal WiFi, scan 10 priority IPs. The key innovation is Hotspot Mode—it aggressively scans a wide range because hotspots assign random IPs."

---

## 📐 DIAGRAM 5: OTP EMAIL VERIFICATION

```mermaid
sequenceDiagram
    participant Student as 📱 Student
    participant App as Flutter App
    participant Backend as Backend API
    participant DB as Firebase
    participant Email as Email Server
    
    Student->>App: Enter Hall Ticket,<br/>Name, Email
    App->>Backend: POST /auth/register/send-otp
    Backend->>DB: Check if Hall Ticket exists<br/>in students collection
    
    alt Hall Ticket found
        DB-->>Backend: Student data returned
        Backend->>Backend: Generate 6-digit OTP<br/>(e.g., 482916)
        Backend->>Backend: Hash OTP with bcrypt<br/>Store in memory (10 min expiry)
        Backend->>Email: Send OTP email via Nodemailer
        Email-->>Student: OTP received in inbox
        Backend-->>App: Success: requestId returned
        
        Student->>App: Enter OTP
        App->>Backend: POST /auth/register/verify-otp<br/>(OTP + requestId)
        Backend->>Backend: Compare hashed OTP
        
        alt OTP matches
            Backend-->>App: ✅ OTP Verified
            App->>App: Show password creation screen
        else OTP wrong
            Backend-->>App: ❌ Invalid OTP (3 attempts left)
        end
    else Hall Ticket not found
        DB-->>Backend: No student found
        Backend-->>App: ❌ Hall Ticket not in records
    end
```

**How to Explain:**
> "The OTP verification has security built-in. When a student requests OTP, backend first checks if the hall ticket exists in the college database. If yes, it generates a random 6-digit number, hashes it with bcrypt, and stores it in memory for 10 minutes. The plain OTP is emailed via Nodemailer. When student enters the OTP, backend hashes it again and compares. If they match, verification succeeds. The OTP is never stored in plain text—only the hash. And it expires after 10 minutes or 5 wrong attempts."

---

## 📐 DIAGRAM 6: DATABASE SCHEMA RELATIONSHIPS

```mermaid
erDiagram
    STUDENTS ||--o{ FEE_HEADS : has
    STUDENTS ||--o| USERS : "registers as"
    STUDENTS ||--o{ PAYMENTS : makes
    PAYMENTS ||--o{ FEE_ALLOCATIONS : contains
    
    STUDENTS {
        string hallTicket PK
        string name
        string email
        string branch
        int year
        array feeHeads
    }
    
    FEE_HEADS {
        string id
        string name
        float amount
        float paidAmount
        float dueAmount
        date dueDate
    }
    
    USERS {
        string id PK
        string hallTicket FK
        string email
        string hashedPassword
        bool emailVerified
        timestamp createdAt
    }
    
    PAYMENTS {
        string paymentId PK
        string hallTicket FK
        float amount
        string status
        timestamp timestamp
        array feeAllocations
    }
    
    FEE_ALLOCATIONS {
        string feeId
        string feeName
        float amount
    }
    
    ADMINS {
        string id PK
        string username
        string hashedPassword
        string role
    }
```

**How to Explain:**
> "This Entity-Relationship diagram shows the database structure. The STUDENTS table is the master data—it exists whether or not a student has registered in the app. Each student has multiple FEE_HEADS embedded as an array. When a student registers, a USERS record is created, linked by hallTicket. Each PAYMENTS record also links to a student via hallTicket. This schema allows us to track which student made which payment, and how that payment was allocated across different fees."

---

## 📐 DIAGRAM 7: ADMIN DASHBOARD NAVIGATION

```mermaid
graph LR
    A[Admin Login<br/>username + password] --> B{Verify Credentials}
    B -->|Valid| C[Set JWT Token<br/>in browser]
    B -->|Invalid| A
    
    C --> D[Dashboard Home]
    D --> E[Overview Page<br/>Key Metrics]
    D --> F[Payments Page<br/>Transaction List]
    D --> G[Students Page<br/>Dues Management]
    D --> H[Queues Page<br/>Not implemented yet]
    D --> I[Reports Page<br/>Generate reports]
    
    F --> F1[Search by Hall Ticket]
    F --> F2[Filter by Date Range]
    F --> F3[View Payment Details]
    F --> F4[Download Receipt PDF]
    
    G --> G1[Search Students]
    G --> G2[View Pending Dues]
    
    I --> I1[Select Date Range]
    I --> I2[Select Fee Type]
    I --> I3[Export as Excel/PDF]
    
    style C fill:#4CAF50
    style E fill:#2196F3
    style F fill:#FF9800
```

**How to Explain:**
> "The admin dashboard has five main sections. After login with admin credentials, they see the Overview page with key metrics like today's revenue and pending payments count. The Payments page shows a searchable, filterable table of all transactions. The Students page lets admins view which students have pending dues. The Reports page allows generating custom reports with date ranges and exporting as Excel or PDF."

---

## 🎯 HOW TO USE THESE DIAGRAMS IN PRESENTATION:

### Option 1: Include in PowerPoint Slides
- Copy the Mermaid code into [mermaid.live](https://mermaid.live/) to generate images
- Take screenshot and paste in slides
- Use during relevant sections

### Option 2: Draw on Whiteboard (If Available)
- Use simplified version
- Draw while explaining (keeps professor engaged)

### Option 3: Show on Screen
- Open [mermaid.live](https://mermaid.live/) during presentation
- Paste code and show live
- Zoom in on relevant parts

---

## 💡 EXPLANATION TIPS FOR EACH DIAGRAM:

### **Diagram 1 (System Architecture):**
- Start here to give big picture
- Point to each coloredbox and explain role
- Explain how arrows show data flow
- Time: 2 minutes

### **Diagram 2 (Payment Flow):**
- Most critical for understanding security
- Go step-by-step through sequence
- Emphasize signature verification (step 8)
- Time: 3-4 minutes

### **Diagram 3 (Authentication):**
- Explain JWT as "digital ticket"
- Show why tokens expire (security)
- Time: 2 minutes

### **Diagram 4 (Network Discovery):**
- Your unique contribution!
- Explain the three fallback layers
- Highlight Hotspot Mode innovation
- Time: 3 minutes

### **Diagram 5 (OTP Verification):**
- Shows security in registration
- Explain why OTP is hashed
- Time: 2 minutes

### **Diagram 6 (Database Schema):**
- Shows data organization
- Explain relationships (one-to-many)
- Time: 2 minutes

### **Diagram 7 (Admin Dashboard):**
- Quick overview of admin features
- Less critical (focus on mobile app)
- Time: 1 minute

---

## ✅ PRACTICE RECOMMENDATIONS:

1. **Print these diagrams** and practice explaining out loud
2. **Time yourself** explaining each one
3. **Use simple analogies**:
   - JWT = Movie ticket
   - Signature = Digital seal
   - Firebase = Cloud filing cabinet
   - OTP Hash = Fingerprint (can't reverse it)
4. **Point while explaining** (on screen or printed diagram)
5. **Practice the Payment Flow diagram most** (it's the core feature)

Good luck with your presentation! 🚀
