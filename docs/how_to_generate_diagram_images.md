# How to Convert Mermaid Diagrams to Images for PowerPoint

## 🎨 **Method 1: Using Mermaid.live** (Recommended)

### Step-by-Step:

1. **Go to:** https://mermaid.live/

2. **You'll see two panels:**
   - Left: Code editor (has example code)
   - Right: Visual diagram preview

3. **Clear the example code** (select all with Ctrl+A, delete)

4. **Copy diagram code from `architecture_diagrams.md`:**
   - Open `d:\BITS_PAY\docs\architecture_diagrams.md`
   - Find "DIAGRAM 1: SYSTEM ARCHITECTURE"
   - Copy everything between the ```mermaid ``` tags

5. **Paste into Mermaid.live** left panel

6. **See the diagram render** on the right side (colored boxes with arrows!)

7. **Download as image:**
   - Click "Actions" dropdown (top right)
   - Select "PNG" or "SVG"
   - Save to your computer

8. **Repeat for all 7 diagrams**

---

## 🖼️ **Method 2: Take Screenshot in VS Code**

1. Open `docs/architecture_diagrams.md` in VS Code
2. Press `Ctrl + Shift + V` to show preview
3. Scroll to the diagram you want
4. Press `Windows + Shift + S` (Windows Snipping Tool)
5. Select the diagram area
6. Paste into PowerPoint (Ctrl + V)

---

## 📋 **All 7 Diagrams You Need:**

### **Diagram 1: System Architecture** (Lines 8-43)
Shows how all 3 components connect (Mobile, Backend, Admin, Firebase, Razorpay)

### **Diagram 2: Payment Flow** (Lines 52-80) ⭐ MOST IMPORTANT
Shows step-by-step payment process with security verification

### **Diagram 3: Authentication Flow** (Lines 89-105)
Shows JWT token login process

### **Diagram 4: Network Discovery** (Lines 114-144) ⭐ YOUR UNIQUE FEATURE
Shows Hotspot Mode automatic server detection

### **Diagram 5: OTP Verification** (Lines 153-187)
Shows email OTP registration flow

### **Diagram 6: Database Schema** (Lines 196-251)
Shows database tables and relationships

### **Diagram 7: Admin Dashboard** (Lines 260-288)
Shows admin panel navigation

---

## 💡 **Tips:**

- **For PowerPoint:** Use PNG format (better compatibility)
- **For Printing:** Use SVG format (better quality)
- **Most Important:** Focus on Diagrams 2, 4 (Payment Flow and Hotspot Mode)
- **Time Saver:** You don't need ALL 7—pick the 3-4 most relevant

---

## ✅ **Quick Check:**

After generating images, you should have files like:
- `system_architecture.png`
- `payment_flow.png`
- `network_discovery.png`
- etc.

Insert these into your PowerPoint slides!
