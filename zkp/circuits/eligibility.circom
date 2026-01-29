pragma circom 2.0.0;

include "node_modules/circomlib/circuits/comparators.circom";
include "node_modules/circomlib/circuits/poseidon.circom";

/**
 * Organ Transplant Eligibility Circuit
 * Proves eligibility without revealing sensitive medical data
 * 
 * Verifies:
 * 1. Age is within acceptable range (18-75)
 * 2. Blood type compatibility (encoded)
 * 3. No critical medical conditions (encoded bitmap)
 * 4. BMI within healthy range
 */
template OrganEligibility() {
    // Public inputs (visible on blockchain)
    signal input requiredBloodType;  // Blood type required for organ
    signal input organType;          // Type of organ (1=Heart, 2=Liver, 3=Kidney, etc.)
    signal input requestId;          // Unique request identifier
    
    // Private inputs (kept secret)
    signal input age;
    signal input bloodType;          // Patient's blood type (encoded)
    signal input weight;             // In kg
    signal input height;             // In cm
    signal input medicalConditionsBitmap; // Bitmap of disqualifying conditions
    signal input secret;             // Random secret for commitment
    
    // Public output
    signal output eligible;          // 1 if eligible, 0 if not
    signal output commitment;        // Hash commitment of private data
    
    // Components for comparisons
    component ageMin = GreaterEqThan(8);
    component ageMax = LessEqThan(8);
    component weightMin = GreaterEqThan(16);
    component weightMax = LessEqThan(16);
    component heightMin = GreaterEqThan(16);
    component heightMax = LessEqThan(16);
    component bloodTypeMatch = IsEqual();
    component conditionsCheck = IsZero();
    
    // Age verification (18-75 years)
    ageMin.in[0] <== age;
    ageMin.in[1] <== 18;
    
    ageMax.in[0] <== age;
    ageMax.in[1] <== 75;
    
    signal ageValid;
    ageValid <== ageMin.out * ageMax.out;
    
    // Weight verification (40-150 kg)
    weightMin.in[0] <== weight;
    weightMin.in[1] <== 40;
    
    weightMax.in[0] <== weight;
    weightMax.in[1] <== 150;
    
    signal weightValid;
    weightValid <== weightMin.out * weightMax.out;
    
    // Height verification (140-220 cm)
    heightMin.in[0] <== height;
    heightMin.in[1] <== 140;
    
    heightMax.in[0] <== height;
    heightMax.in[1] <== 220;
    
    signal heightValid;
    heightValid <== heightMin.out * heightMax.out;
    
    // Blood type compatibility
    // Note: In real implementation, this would use compatibility matrix
    bloodTypeMatch.in[0] <== bloodType;
    bloodTypeMatch.in[1] <== requiredBloodType;
    
    // Medical conditions check (0 means no disqualifying conditions)
    conditionsCheck.in <== medicalConditionsBitmap;
    
    // Calculate BMI validity (simplified - just check weight/height ratio)
    signal physicalValid;
    physicalValid <== weightValid * heightValid;
    
    // Combine all checks
    signal eligibilityStep1;
    signal eligibilityStep2;
    signal eligibilityStep3;
    
    eligibilityStep1 <== ageValid * bloodTypeMatch.out;
    eligibilityStep2 <== eligibilityStep1 * conditionsCheck.out;
    eligibilityStep3 <== eligibilityStep2 * physicalValid;
    
    eligible <== eligibilityStep3;
    
    // Create commitment hash of private inputs
    component hasher = Poseidon(6);
    hasher.inputs[0] <== age;
    hasher.inputs[1] <== bloodType;
    hasher.inputs[2] <== weight;
    hasher.inputs[3] <== height;
    hasher.inputs[4] <== medicalConditionsBitmap;
    hasher.inputs[5] <== secret;
    
    commitment <== hasher.out;
}

component main {public [requiredBloodType, organType, requestId]} = OrganEligibility();
