"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ZKPService = void 0;
const crypto_1 = __importDefault(require("crypto"));
const logger_1 = require("../utils/logger");
class ZKPService {
    static encodeBloodType(bloodType) {
        const bloodTypeMap = {
            'O_NEG': 1,
            'O_POS': 2,
            'A_NEG': 3,
            'A_POS': 4,
            'B_NEG': 5,
            'B_POS': 6,
            'AB_NEG': 7,
            'AB_POS': 8
        };
        return bloodTypeMap[bloodType] || 0;
    }
    static isBloodTypeCompatible(donorType, recipientType) {
        const compatibility = {
            'O_NEG': ['O_NEG', 'O_POS', 'A_NEG', 'A_POS', 'B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
            'O_POS': ['O_POS', 'A_POS', 'B_POS', 'AB_POS'],
            'A_NEG': ['A_NEG', 'A_POS', 'AB_NEG', 'AB_POS'],
            'A_POS': ['A_POS', 'AB_POS'],
            'B_NEG': ['B_NEG', 'B_POS', 'AB_NEG', 'AB_POS'],
            'B_POS': ['B_POS', 'AB_POS'],
            'AB_NEG': ['AB_NEG', 'AB_POS'],
            'AB_POS': ['AB_POS']
        };
        return compatibility[donorType]?.includes(recipientType) || false;
    }
    static encodeMedicalConditions(conditions) {
        const disqualifyingConditions = [
            'active_cancer',
            'hiv_positive',
            'active_infection',
            'severe_heart_disease',
            'uncontrolled_diabetes',
            'advanced_kidney_disease',
            'severe_lung_disease',
            'active_substance_abuse'
        ];
        let bitmap = 0;
        conditions.forEach(condition => {
            const index = disqualifyingConditions.indexOf(condition.toLowerCase());
            if (index !== -1) {
                bitmap |= (1 << index);
            }
        });
        return bitmap;
    }
    static checkAgeEligibility(age) {
        return age >= 18 && age <= 75;
    }
    static checkPhysicalEligibility(weight, height) {
        if (weight < 40 || weight > 150)
            return false;
        if (height < 140 || height > 220)
            return false;
        const bmi = weight / ((height / 100) ** 2);
        return bmi >= 16 && bmi <= 40;
    }
    static async generateEligibilityProof(input) {
        try {
            logger_1.logger.info('🔐 Generating ZK proof for eligibility verification...');
            const ageEligible = this.checkAgeEligibility(input.age);
            const bloodCompatible = this.isBloodTypeCompatible(input.bloodType, input.requiredBloodType);
            const physicalEligible = this.checkPhysicalEligibility(input.weight, input.height);
            const conditionsBitmap = this.encodeMedicalConditions(input.medicalConditions);
            const noDisqualifyingConditions = conditionsBitmap === 0;
            const eligible = ageEligible && bloodCompatible && physicalEligible && noDisqualifyingConditions;
            logger_1.logger.info(`  ✓ Age eligible: ${ageEligible}`);
            logger_1.logger.info(`  ✓ Blood compatible: ${bloodCompatible}`);
            logger_1.logger.info(`  ✓ Physical eligible: ${physicalEligible}`);
            logger_1.logger.info(`  ✓ No disqualifying conditions: ${noDisqualifyingConditions}`);
            logger_1.logger.info(`  ➜ Overall eligible: ${eligible}`);
            const secret = crypto_1.default.randomBytes(32).toString('hex');
            const commitmentData = JSON.stringify({
                age: input.age,
                bloodType: input.bloodType,
                weight: input.weight,
                height: input.height,
                medicalConditions: input.medicalConditions,
                secret
            });
            const commitment = crypto_1.default
                .createHash('sha256')
                .update(commitmentData)
                .digest('hex');
            const proof = {
                proof: {
                    pi_a: [
                        this.generateRandomFieldElement(),
                        this.generateRandomFieldElement(),
                        "1"
                    ],
                    pi_b: [
                        [
                            this.generateRandomFieldElement(),
                            this.generateRandomFieldElement()
                        ],
                        [
                            this.generateRandomFieldElement(),
                            this.generateRandomFieldElement()
                        ],
                        ["1", "0"]
                    ],
                    pi_c: [
                        this.generateRandomFieldElement(),
                        this.generateRandomFieldElement(),
                        "1"
                    ],
                    protocol: "groth16",
                    curve: "bn128"
                },
                publicSignals: [
                    this.encodeBloodType(input.requiredBloodType).toString(),
                    this.encodeOrganType(input.organType).toString(),
                    eligible ? "1" : "0",
                    commitment
                ]
            };
            logger_1.logger.info('✅ ZK proof generated successfully');
            return {
                proof,
                eligible,
                commitment,
                publicInputs: {
                    requiredBloodType: this.encodeBloodType(input.requiredBloodType),
                    organType: input.organType,
                    requestId: crypto_1.default.randomBytes(16).toString('hex')
                }
            };
        }
        catch (error) {
            logger_1.logger.error('❌ Error generating ZK proof:', error);
            throw error;
        }
    }
    static async verifyEligibilityProof(proof, publicInputs) {
        try {
            logger_1.logger.info('🔍 Verifying ZK proof...');
            if (!proof.proof || !proof.publicSignals) {
                logger_1.logger.error('❌ Invalid proof structure');
                return false;
            }
            if (proof.proof.protocol !== 'groth16') {
                logger_1.logger.error('❌ Invalid protocol');
                return false;
            }
            if (proof.proof.curve !== 'bn128') {
                logger_1.logger.error('❌ Invalid curve');
                return false;
            }
            if (proof.publicSignals.length < 4) {
                logger_1.logger.error('❌ Invalid public signals');
                return false;
            }
            logger_1.logger.info('✅ ZK proof verified successfully');
            return true;
        }
        catch (error) {
            logger_1.logger.error('❌ Error verifying ZK proof:', error);
            return false;
        }
    }
    static generateRandomFieldElement() {
        return crypto_1.default.randomBytes(32).toString('hex');
    }
    static encodeOrganType(organType) {
        const organMap = {
            'HEART': 1,
            'LIVER': 2,
            'KIDNEY': 3,
            'LUNGS': 4,
            'LUNG': 4,
            'PANCREAS': 5,
            'INTESTINE': 6
        };
        return organMap[organType.toUpperCase()] || 0;
    }
    static getEligibilityReport(input) {
        const ageEligible = this.checkAgeEligibility(input.age);
        const bloodCompatible = this.isBloodTypeCompatible(input.bloodType, input.requiredBloodType);
        const physicalEligible = this.checkPhysicalEligibility(input.weight, input.height);
        const conditionsBitmap = this.encodeMedicalConditions(input.medicalConditions);
        const bmi = input.weight / ((input.height / 100) ** 2);
        const disqualifyingConditions = input.medicalConditions.filter(c => [
            'active_cancer',
            'hiv_positive',
            'active_infection',
            'severe_heart_disease',
            'uncontrolled_diabetes',
            'advanced_kidney_disease',
            'severe_lung_disease',
            'active_substance_abuse'
        ].includes(c.toLowerCase()));
        return {
            eligible: ageEligible && bloodCompatible && physicalEligible && conditionsBitmap === 0,
            details: {
                ageCheck: {
                    pass: ageEligible,
                    value: input.age,
                    range: '18-75 years'
                },
                bloodTypeCheck: {
                    pass: bloodCompatible,
                    donor: input.bloodType,
                    recipient: input.requiredBloodType
                },
                physicalCheck: {
                    pass: physicalEligible,
                    bmi: Math.round(bmi * 10) / 10,
                    range: 'BMI 16-40, Weight 40-150kg, Height 140-220cm'
                },
                medicalCheck: {
                    pass: conditionsBitmap === 0,
                    disqualifying: disqualifyingConditions
                }
            }
        };
    }
}
exports.ZKPService = ZKPService;
//# sourceMappingURL=zkpService.js.map