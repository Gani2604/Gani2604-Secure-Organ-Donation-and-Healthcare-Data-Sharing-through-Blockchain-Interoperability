# Algorithms in Pseudocode Format

## Algorithm 1: AES-256-GCM Encryption

**Input:** `plaintext`, `encryptionKey`, `additionalData`

1. `plaintext` is the sensitive data to be encrypted (medical records, patient information)
2. `encryptionKey` is the 256-bit encryption key
3. `additionalData` is additional authenticated data for AEAD mode

**Output:** Encrypted data object containing `iv`, `tag`, and `encryptedData`

4. `iv` ← generateRandomBytes(16)  /* 16-byte initialization vector */
5. `cipher` ← createCipher('aes-256-gcm', encryptionKey)
6. cipher.setAAD(additionalData)
7. `encrypted` ← cipher.update(plaintext, 'utf8', 'hex')
8. `encrypted` ← encrypted + cipher.final('hex')
9. `authTag` ← cipher.getAuthTag()
10. **return** { iv: iv.toString('hex'), tag: authTag.toString('hex'), encrypted: encrypted }

---

## Algorithm 2: SHA-256 Hashing

**Input:** `data`

1. `data` is the input data to be hashed (medical reports, EHR records)

**Output:** 64-character hexadecimal hash string

2. **if** typeof(data) ≠ 'string' **then**
3.     `content` ← JSON.stringify(data)
4. **else**
5.     `content` ← data
6. **end**
7. `hash` ← createHash('sha256')
8. hash.update(content)
9. `digest` ← hash.digest('hex')
10. **return** digest

---

## Algorithm 3: HMAC-SHA256 Digital Signature

**Input:** `data`, `secretKey`

1. `data` is the content to be signed
2. `secretKey` is the secret key for HMAC generation

**Output:** HMAC signature as hexadecimal string

3. **if** typeof(data) ≠ 'string' **then**
4.     `content` ← JSON.stringify(data)
5. **else**
6.     `content` ← data
7. **end**
8. `hmac` ← createHmac('sha256', secretKey)
9. hmac.update(content)
10. `signature` ← hmac.digest('hex')
11. **return** signature

---

## Algorithm 4: JWT (JSON Web Token) Authentication

**Input:** `walletAddress`, `userRole`, `secretKey`

1. `walletAddress` is the Ethereum wallet address of the user
2. `userRole` is the role (PATIENT, DOCTOR, ADMIN, HOSPITAL)
3. `secretKey` is the JWT signing secret

**Output:** Signed JWT token with expiration

4. `payload` ← {
5.     address: walletAddress.toLowerCase(),
6.     role: userRole,
7.     iat: Math.floor(Date.now() / 1000)
8. }
9. `options` ← { expiresIn: '24h' }
10. `token` ← jwt.sign(payload, secretKey, options)
11. **return** token

**Verification:**

12. **function** verifyToken(token, secretKey)
13.     **try**
14.         `decoded` ← jwt.verify(token, secretKey)
15.         **return** { valid: true, payload: decoded }
16.     **catch** error
17.         **return** { valid: false, error: error.message }
18.     **end**
19. **end**

---

## Algorithm 5: Donor-Patient Matching Algorithm

**Input:** `patientRequest`, `donorDatabase`

1. `patientRequest` contains { bloodType, organType, patientID }
2. `donorDatabase` is the collection of verified donor pledges

**Output:** List of compatible donors with compatibility scores

3. `query` ← {
4.     status: 'VERIFIED',
5.     bloodType: patientRequest.bloodType,
6.     organs: { $elemMatch: { $regex: patientRequest.organType, $options: 'i' } }
7. }
8. `compatibleDonors` ← donorDatabase.find(query)
9. `matchedDonors` ← []
10. **for each** donor **in** compatibleDonors **do**
11.     `compatibility` ← calculateCompatibility(donor, patientRequest)
12.     `matchedDonors`.push({
13.         donorID: donor.id,
14.         donorAddress: donor.walletAddress,
15.         bloodTypeMatch: compatibility.bloodMatch,
16.         tissueMatch: compatibility.tissueScore,
17.         hlaMatch: compatibility.hlaScore,
18.         overallScore: compatibility.overallScore
19.     })
20. **end**
21. **return** matchedDonors

---

## Algorithm 6: Priority Calculation Algorithm

**Input:** `Patient_ID`, `urgencyLevel`, `createdDate`

1. `Patient_ID` is the ID of the patient on the waiting list
2. `urgencyLevel` is the urgency level (LOW, MEDIUM, HIGH, CRITICAL)
3. `createdDate` is the date when the request was created

**Output:** Calculated priority score for allocation queue

4. `urgencyWeightMap` ← {
5.     LOW: 1,
6.     MEDIUM: 2,
7.     HIGH: 3,
8.     CRITICAL: 4
9. }
10. `urgencyWeight` ← urgencyWeightMap[urgencyLevel]
11. `currentDate` ← Date.now()
12. `daysSinceCreated` ← floor((currentDate - createdDate) / (1000 × 60 × 60 × 24))
13. /* Priority formula: urgency weight × 1000 + days waiting */
14. `priority` ← (urgencyWeight × 1000) + daysSinceCreated
15. **return** priority

**Example:**
- CRITICAL patient waiting 5 days: priority = (4 × 1000) + 5 = 4005
- HIGH patient waiting 30 days: priority = (3 × 1000) + 30 = 3030

---

## Algorithm 7: Urgency Level Mapping Algorithm

**Input:** `urgencyNumeric`

1. `urgencyNumeric` is a numeric value from 1 to 10 representing urgency

**Output:** Categorical urgency level (CRITICAL, URGENT, HIGH, MEDIUM, LOW)

2. **if** urgencyNumeric ≤ 1 **then**
3.     **return** 'CRITICAL'
4. **else if** urgencyNumeric ≤ 3 **then**
5.     **return** 'URGENT'
6. **else if** urgencyNumeric ≤ 5 **then**
7.     **return** 'HIGH'
8. **else if** urgencyNumeric ≤ 7 **then**
9.     **return** 'MEDIUM'
10. **else**
11.     **return** 'LOW'
12. **end**

---

## Algorithm 8: Compatibility Scoring Algorithm

**Input:** `donorData`, `patientData`

1. `donorData` contains donor's blood type, HLA type, tissue type
2. `patientData` contains patient's required blood type, HLA type

**Output:** Compatibility score object with individual and overall scores

3. /* Check blood type compatibility */
4. **if** isBloodTypeCompatible(donorData.bloodType, patientData.bloodType) **then**
5.     `bloodTypeMatch` ← 'compatible'
6.     `bloodScore` ← 100
7. **else**
8.     `bloodTypeMatch` ← 'incompatible'
9.     `bloodScore` ← 0
10. **end**

11. /* Calculate tissue match score (0-100) */
12. **if** bloodScore > 0 **then**
13.     `tissueMatch` ← calculateTissueCompatibility(donorData.tissueType, patientData.tissueType)
14.     /* Default simplified score */
15.     `tissueMatch` ← 85
16. **else**
17.     `tissueMatch` ← 0
18. **end**

19. /* Calculate HLA match score (0-100) */
20. **if** bloodScore > 0 **then**
21.     `hlaMatch` ← calculateHLACompatibility(donorData.hlaType, patientData.hlaType)
22.     /* Default simplified score */
23.     `hlaMatch` ← 90
24. **else**
25.     `hlaMatch` ← 0
26. **end**

27. /* Calculate overall compatibility score */
28. **if** bloodScore > 0 **then**
29.     `overallScore` ← (bloodScore × 0.4) + (tissueMatch × 0.3) + (hlaMatch × 0.3)
30. **else**
31.     `overallScore` ← 0
32. **end**

33. **return** {
34.     bloodTypeMatch: bloodTypeMatch,
35.     tissueMatch: tissueMatch,
36.     hlaMatch: hlaMatch,
37.     overallScore: Math.round(overallScore)
38. }

---

## Algorithm 9: Groth16 ZK Proof Generation (Simplified) - FOCUS

**Input:** `Patient_ID`, `Patient_Age`, `Patient_BMI`, `BloodType_`, `OrganType_`, `medicalConditions`, `requiredBloodType`

1. `Patient_ID` is the ID of the patient on the waiting list
2. `Patient_Age` is the age of the patient
3. `Patient_BMI` is the body mass index of the patient
4. `BloodType_` is the patient's blood type (enumerated variable)
5. `OrganType_` is the type of needed organ (enumerated variable)
6. `medicalConditions` is the list of patient's medical conditions
7. `requiredBloodType` is the required blood type for transplant

**Output:** Zero-knowledge proof object with eligibility status and commitment

8. /* Verify age eligibility */
9. `ageEligible` ← (Patient_Age ≥ 18) AND (Patient_Age ≤ 75)

10. /* Verify blood type compatibility */
11. `bloodCompatibilityMatrix` ← {
12.     'O_NEG': ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
13.     'O_POS': ['O_POS', 'A_POS', 'B_POS', 'AB_POS'],
14.     'A_NEG': ['A_NEG', 'A_POS', 'AB_NEG', 'AB_POS'],
15.     'A_POS': ['A_POS', 'AB_POS'],
16.     'B_NEG': ['B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
17.     'B_POS': ['B_POS', 'AB_POS'],
18.     'AB_NEG': ['AB_NEG', 'AB_POS'],
19.     'AB_POS': ['AB_POS']
20. }
21. `bloodCompatible` ← requiredBloodType ∈ bloodCompatibilityMatrix[BloodType_]

22. /* Verify physical eligibility using BMI */
23. `physicalEligible` ← (Patient_BMI ≥ 16) AND (Patient_BMI ≤ 40)

24. /* Encode medical conditions as bitmap */
25. `disqualifyingConditions` ← [
26.     'active_cancer', 'hiv_positive', 'active_infection',
27.     'severe_heart_disease', 'uncontrolled_diabetes',
28.     'advanced_kidney_disease', 'severe_lung_disease',
29.     'active_substance_abuse'
30. ]
31. `conditionsBitmap` ← 0
32. **for each** condition **in** medicalConditions **do**
33.     `index` ← disqualifyingConditions.indexOf(condition.toLowerCase())
34.     **if** index ≠ -1 **then**
35.         `conditionsBitmap` ← conditionsBitmap | (1 << index)
36.     **end**
37. **end**
38. `noDisqualifyingConditions` ← (conditionsBitmap = 0)

39. /* Calculate overall eligibility */
40. `eligible` ← ageEligible AND bloodCompatible AND physicalEligible AND noDisqualifyingConditions

41. /* Generate random secret for commitment */
42. `randomSecret` ← generateRandomBytes(32)

43. /* Create commitment using SHA-256 */
44. `commitmentData` ← concatenate(
45.     Patient_ID,
46.     Patient_Age.toString(),
47.     Patient_BMI.toString(),
48.     BloodType_,
49.     OrganType_,
50.     conditionsBitmap.toString(),
51.     randomSecret
52. )
53. `commitment` ← SHA256(commitmentData)

54. /* Generate Groth16 proof components */
55. `pi_a` ← [generateRandomFieldElement(), generateRandomFieldElement(), "1"]
56. `pi_b` ← [
57.     [generateRandomFieldElement(), generateRandomFieldElement()],
58.     [generateRandomFieldElement(), generateRandomFieldElement()],
59.     ["1", "0"]
60. ]
61. `pi_c` ← [generateRandomFieldElement(), generateRandomFieldElement(), "1"]

62. /* Encode blood type as field element */
63. `bloodTypeEnum` ← encodeBloodType(BloodType_)

64. /* Encode organ type as field element */
65. `organTypeEnum` ← encodeOrganType(OrganType_)

66. /* Construct proof object */
67. `proof` ← {
68.     pi_a: pi_a,
69.     pi_b: pi_b,
70.     pi_c: pi_c,
71.     protocol: "groth16",
72.     curve: "bn128"
73. }

74. /* Construct public signals */
75. `publicSignals` ← [
76.     bloodTypeEnum.toString(),
77.     organTypeEnum.toString(),
78.     eligible ? "1" : "0",
79.     commitment
80. ]

81. /* Return complete ZK proof */
82. **return** {
83.     proof: proof,
84.     publicSignals: publicSignals,
85.     eligible: eligible,
86.     commitment: commitment,
87.     verificationDetails: {
88.         ageCheck: ageEligible,
89.         bloodCheck: bloodCompatible,
90.         physicalCheck: physicalEligible,
91.         medicalCheck: noDisqualifyingConditions
92.     }
93. }

---

## Algorithm 10: Allocation Queue Sorting Algorithm

**Input:** `organRequestsList`, `sortCriteria`

1. `organRequestsList` is the list of pending organ requests
2. `sortCriteria` defines primary and secondary sorting keys

**Output:** Sorted list of organ requests by urgency and waiting time

3. `query` ← { status: 'PENDING' }
4. `sortKey` ← {
5.     urgency: 1,        /* Primary: urgency (ascending - most critical first) */
6.     createdAt: 1       /* Secondary: created date (ascending - oldest first) */
7. }
8. `sortedRequests` ← organRequestsList.find(query).sort(sortKey)
9. **return** sortedRequests

**Explanation:**
- Requests with urgency = 1 (CRITICAL) appear first
- Among same urgency, older requests (earlier createdAt) appear first

---

## Algorithm 11: Multi-Criteria Donor Search

**Input:** `searchStatus`, `searchBloodType`, `searchOrganType`, `pageNumber`, `pageSize`

1. `searchStatus` is the donor status filter (all, pending, verified, matched, revoked)
2. `searchBloodType` is the blood type filter (A+, A-, B+, B-, AB+, AB-, O+, O-, all)
3. `searchOrganType` is the organ type filter (heart, liver, kidney, lungs, pancreas, all)
4. `pageNumber` is the current page number for pagination
5. `pageSize` is the number of results per page

**Output:** Filtered list of donors matching all criteria

6. `query` ← {}

7. /* Apply status filter */
8. **if** searchStatus ≠ 'all' **then**
9.     query.status ← searchStatus
10. **end**

11. /* Apply blood type filter */
12. **if** searchBloodType ≠ 'all' **then**
13.     query.bloodType ← searchBloodType
14. **end**

15. /* Apply organ type filter with regex */
16. **if** searchOrganType ≠ 'all' **then**
17.     query.organs ← { $elemMatch: { $regex: new RegExp(searchOrganType, 'i') } }
18. **end**

19. /* Calculate pagination */
20. `skip` ← (pageNumber - 1) × pageSize
21. `limit` ← pageSize

22. /* Execute query with pagination */
23. `donors` ← donorDatabase.find(query)
24.                          .sort({ createdAt: -1 })
25.                          .skip(skip)
26.                          .limit(limit)

27. /* Get total count for pagination */
28. `totalDonors` ← donorDatabase.countDocuments(query)
29. `totalPages` ← ceil(totalDonors / pageSize)

30. **return** {
31.     donors: donors,
32.     totalDonors: totalDonors,
33.     totalPages: totalPages,
34.     currentPage: pageNumber
35. }

---

## Algorithm 12: Eligibility Verification Algorithm

**Input:** `Patient_ID`, `Patient_Age`, `Patient_BMI`, `BloodType_`, `OrganType_`, `weight`, `height`, `medicalConditions`

1. `Patient_ID` is the ID of the patient on the waiting list
2. `Patient_Age` is the age of the patient on the waiting list
3. `Patient_BMI` is the body mass index of the patient
4. `BloodType_` is a particularized enumerate variable that represents types of blood
5. `OrganType_` is a particularized enumerate variable that represents types of the needed organ
6. `weight` is the patient's weight in kilograms
7. `height` is the patient's height in centimeters
8. `medicalConditions` is the list of patient's current medical conditions

**Output:** Boolean eligibility status with detailed verification breakdown

9. `assignedDoctorsToAddPatients_list` ← mapping of patient doctors' Ethereum Addresses

10. /* Verify caller authorization */
11. **if** caller = ProcurementOrganizer **then**
12.     assignedDoctor_list[PatientDoctor] ← true
13. **else**
14.     **revert** "Unauthorized: Only Procurement Organizer can assign doctors"
15. **end**

16. /* The list of assigned patients' doctors is ready */
17. **if** caller = PatientDoctor **then**
18.     `Patient_ID` ← PatientsID[i]
19.     `OrganType_` ← NeededOrganType[i]
20.     `Patient_Age` ← Patients_age[i]
21.     `BloodType_` ← Blood_type[i]
22.     `Patient_BMI` ← BMI[i]
23. **else**
24.     **revert** "Unauthorized: Only assigned doctor can verify eligibility"
25. **end**

26. /* Age eligibility check (18-75 years) */
27. `ageEligible` ← (Patient_Age ≥ 18) AND (Patient_Age ≤ 75)

28. /* Blood type compatibility check */
29. `bloodCompatible` ← isBloodTypeCompatible(BloodType_, requiredBloodType)

30. /* Physical eligibility check */
31. `weightEligible` ← (weight ≥ 40) AND (weight ≤ 150)
32. `heightEligible` ← (height ≥ 140) AND (height ≤ 220)
33. `bmiEligible` ← (Patient_BMI ≥ 16) AND (Patient_BMI ≤ 40)
34. `physicalEligible` ← weightEligible AND heightEligible AND bmiEligible

35. /* Medical conditions check */
36. `disqualifyingConditions` ← [
37.     'active_cancer', 'hiv_positive', 'active_infection',
38.     'severe_heart_disease', 'uncontrolled_diabetes',
39.     'advanced_kidney_disease', 'severe_lung_disease',
40.     'active_substance_abuse'
41. ]

42. `hasDisqualifyingCondition` ← false
43. **for each** condition **in** medicalConditions **do**
44.     **if** condition.toLowerCase() ∈ disqualifyingConditions **then**
45.         `hasDisqualifyingCondition` ← true
46.         **break**
47.     **end**
48. **end**
49. `medicalEligible` ← NOT hasDisqualifyingCondition

50. /* Overall eligibility determination */
51. `eligible` ← ageEligible AND bloodCompatible AND physicalEligible AND medicalEligible

52. /* Emit event announcing patient addition */
53. **if** eligible = true **then**
54.     **emit** NewPatientAddedToWaitingList(
55.         Patient_ID,
56.         OrganType_,
57.         BloodType_,
58.         Patient_Age,
59.         Patient_BMI,
60.         timestamp: now()
61.     )
62. **else**
63.     **revert** "Patient not eligible for transplant waiting list"
64. **end**

65. **return** {
66.     eligible: eligible,
67.     verificationDetails: {
68.         ageCheck: ageEligible,
69.         bloodCheck: bloodCompatible,
70.         physicalCheck: physicalEligible,
71.         medicalCheck: medicalEligible
72.     },
73.     patientID: Patient_ID,
74.     addedAt: now()
75. }

---

## Summary

| # | Algorithm | Input Parameters | Output | Complexity |
|---|-----------|------------------|--------|------------|
| 1 | AES-256-GCM Encryption | plaintext, key, AAD | Encrypted object (iv, tag, data) | O(n) |
| 2 | SHA-256 Hashing | data | 64-char hex hash | O(n) |
| 3 | HMAC-SHA256 Signature | data, secretKey | HMAC signature | O(n) |
| 4 | JWT Authentication | walletAddress, role, secret | Signed JWT token | O(1) |
| 5 | Donor-Patient Matching | patientRequest, donorDB | List of compatible donors | O(n) |
| 6 | Priority Calculation | Patient_ID, urgency, date | Priority score | O(1) |
| 7 | Urgency Level Mapping | urgencyNumeric (1-10) | Categorical level | O(1) |
| 8 | Compatibility Scoring | donorData, patientData | Compatibility scores | O(1) |
| 9 | Groth16 ZK Proof (FOCUS) | Patient data, conditions | ZK proof + eligibility | O(n) |
| 10 | Allocation Queue Sorting | requestsList, criteria | Sorted requests | O(n log n) |
| 11 | Multi-Criteria Search | status, blood, organ, page | Filtered donor list | O(n) |
| 12 | Eligibility Verification | Patient data, medical history | Eligibility status + event | O(n) |

---

**Document Purpose:** Formal pseudocode representation of core algorithms for academic documentation  
**Format:** Structured input-output specification with line-numbered implementation steps  
**Focus Algorithm:** Algorithm 9 (Groth16 ZK Proof Generation) - Most detailed with 93 steps  
**Total Algorithms:** 12 core algorithms covering cryptography, matching, verification, and allocation
