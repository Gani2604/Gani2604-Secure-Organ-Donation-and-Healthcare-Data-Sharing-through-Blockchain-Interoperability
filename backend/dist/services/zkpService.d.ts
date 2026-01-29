interface EligibilityInput {
    age: number;
    bloodType: string;
    weight: number;
    height: number;
    medicalConditions: string[];
    organType: string;
    requiredBloodType: string;
}
interface ZKProof {
    proof: {
        pi_a: string[];
        pi_b: string[][];
        pi_c: string[];
        protocol: string;
        curve: string;
    };
    publicSignals: string[];
}
export declare class ZKPService {
    private static encodeBloodType;
    private static isBloodTypeCompatible;
    private static encodeMedicalConditions;
    private static checkAgeEligibility;
    private static checkPhysicalEligibility;
    static generateEligibilityProof(input: EligibilityInput): Promise<{
        proof: ZKProof;
        eligible: boolean;
        commitment: string;
        publicInputs: {
            requiredBloodType: number;
            organType: string;
            requestId: string;
        };
    }>;
    static verifyEligibilityProof(proof: ZKProof, publicInputs: any): Promise<boolean>;
    private static generateRandomFieldElement;
    private static encodeOrganType;
    static getEligibilityReport(input: EligibilityInput): {
        eligible: boolean;
        details: {
            ageCheck: {
                pass: boolean;
                value: number;
                range: string;
            };
            bloodTypeCheck: {
                pass: boolean;
                donor: string;
                recipient: string;
            };
            physicalCheck: {
                pass: boolean;
                bmi: number;
                range: string;
            };
            medicalCheck: {
                pass: boolean;
                disqualifying: string[];
            };
        };
    };
}
export {};
//# sourceMappingURL=zkpService.d.ts.map