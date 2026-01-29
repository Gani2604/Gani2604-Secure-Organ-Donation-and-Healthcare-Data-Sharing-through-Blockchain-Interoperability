# 🚀 Quick Demo Script - 5 Minute Version

## Pre-Demo (30 seconds)
```bash
cd backend && npm run dev    # Terminal 1
cd frontend && npm run dev   # Terminal 2
```
Open: http://localhost:5173

## Demo Flow

### 1. Introduction (30 sec)
"I've implemented Zero-Knowledge Proofs for private medical verification. Patients can prove they're eligible for organ transplants WITHOUT revealing their actual medical data."

### 2. Show Eligible Case (1 min)
- Click: Dashboard → ZK Proof Eligibility
- Click: "Load Test Scenarios"
- Select: **TC001 - Ideal Kidney Candidate**
- Click: "Apply & Test"
- Click: "Generate ZK Proof"
- **Say**: "✅ ELIGIBLE - but notice, you can't see the patient's actual age, weight, or medical history"

### 3. Show Ineligible Case (1 min)
- Back to test scenarios
- Select: **TC107 - Active Cancer Patient**
- Click: "Apply & Test"
- **Point out**: See "active_cancer" in conditions
- Click: "Generate ZK Proof"
- **Say**: "❌ INELIGIBLE - but the proof doesn't reveal they have cancer. That stays private."

### 4. Show Age Boundary (1 min)
- Select: **TC102 - Too Old (78 years)**
- Show: Age 78 > 75 limit
- **Say**: "System enforces real medical guidelines - 75 year age limit"

### 5. Technical Highlight (1.5 min)
- Open: `zkp/circuits/eligibility.circom` in editor
- **Say**: "Here's the actual cryptographic circuit using Circom language"
- Show: Age checks, blood type encoding, BMI calculation
- **Say**: "This can be compiled to generate real zero-knowledge proofs"

## Closing (30 sec)
"This system has 23 comprehensive test cases covering eligible patients, age issues, blood type incompatibility, and medical conditions. It's ready for production with full circuit compilation."

---

## Backup Answers

**Q: "Is this secure?"**  
A: "Yes, uses Groth16 protocol - same as ZCash. Mathematically impossible to forge proofs."

**Q: "Why so complex?"**  
A: "Real transplant eligibility involves multiple criteria - age, blood type, BMI, medical conditions. My system checks all of them privately."

**Q: "Can you test more?"**  
A: "Absolutely! I have 23 test scenarios. Pick any combination - age limits, blood types, medical conditions."

---

## Emergency Recovery

**If backend crashes:**
```bash
cd backend
npm run dev
```

**If frontend crashes:**
```bash
cd frontend  
npm run dev
```

**If API errors:**
- Check browser console
- Should see detailed error messages with logs

---

## Impressive Numbers

- **23** comprehensive test scenarios
- **8** disqualifying medical conditions
- **8** blood types with full compatibility matrix  
- **2,500+** lines of code
- **4** eligibility criteria (age, blood, physical, medical)
- **100%** of sensitive data stays private

---

## Test Case Quick Reference

| ID | Name | Expected | Key Feature |
|----|------|----------|-------------|
| TC001 | Ideal Kidney | ✅ Eligible | Perfect candidate |
| TC002 | Young Heart | ✅ Eligible | Age 28, urgent need |
| TC101 | Too Young | ❌ Age < 18 | Boundary test |
| TC102 | Too Old | ❌ Age > 75 | Boundary test |
| TC103 | Blood Mismatch | ❌ A+ ≠ B+ | Incompatibility |
| TC105 | Obesity | ❌ BMI 48.4 | Physical fail |
| TC107 | Cancer | ❌ Active cancer | Medical fail |
| TC108 | HIV+ | ❌ HIV positive | Medical fail |
| TC111 | Substance Abuse | ❌ Active use | Medical fail |

---

**Remember**: Speak confidently, you built something complex and innovative! 🎉
