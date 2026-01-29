const { expect } = require('chai');
const { BN, expectEvent, expectRevert, time } = require('@openzeppelin/test-helpers');

const EHRRegistry = artifacts.require('EHRRegistry');

contract('EHRRegistry', (accounts) => {
  let ehrRegistry;
  const admin = accounts[0];
  const doctor1 = accounts[1];
  const doctor2 = accounts[2];
  const patient1 = accounts[3];
  const patient2 = accounts[4];
  const nonUser = accounts[5];

  beforeEach(async () => {
    ehrRegistry = await EHRRegistry.new(admin, { from: admin });
    
    // Grant roles
    await ehrRegistry.grantDoctorRole(doctor1, { from: admin });
    await ehrRegistry.grantDoctorRole(doctor2, { from: admin });
    await ehrRegistry.grantPatientRole(patient1, { from: admin });
    await ehrRegistry.grantPatientRole(patient2, { from: admin });
  });

  describe('Deployment', () => {
    it('should set the correct admin', async () => {
      const isAdmin = await ehrRegistry.isAdmin(admin);
      expect(isAdmin).to.be.true;
    });

    it('should initialize with zero records', async () => {
      const totalRecords = await ehrRegistry.getTotalRecords();
      expect(totalRecords.toString()).to.equal('0');
    });
  });

  describe('EHR Upload', () => {
    const dataHash = "QmTestHash123456789";
    const recordType = "diagnosis";

    it('should allow patient to upload their own EHR', async () => {
      const receipt = await ehrRegistry.uploadEHR(
        patient1,
        dataHash,
        recordType,
        { from: patient1 }
      );

      expectEvent(receipt, 'EHRUploaded', {
        recordId: '1',
        patientAddress: patient1,
        uploadedBy: patient1,
        recordType: recordType
      });

      const totalRecords = await ehrRegistry.getTotalRecords();
      expect(totalRecords.toString()).to.equal('1');
    });

    it('should allow doctor to upload EHR with patient consent', async () => {
      // Grant consent first
      await ehrRegistry.grantConsent(doctor1, "Medical treatment", { from: patient1 });

      const receipt = await ehrRegistry.uploadEHR(
        patient1,
        dataHash,
        recordType,
        { from: doctor1 }
      );

      expectEvent(receipt, 'EHRUploaded', {
        recordId: '1',
        patientAddress: patient1,
        uploadedBy: doctor1,
        recordType: recordType
      });
    });

    it('should not allow doctor to upload without consent', async () => {
      await expectRevert(
        ehrRegistry.uploadEHR(
          patient1,
          dataHash,
          recordType,
          { from: doctor1 }
        ),
        'Doctor does not have consent to upload'
      );
    });

    it('should not allow patient to upload for another patient', async () => {
      await expectRevert(
        ehrRegistry.uploadEHR(
          patient2,
          dataHash,
          recordType,
          { from: patient1 }
        ),
        'Patients can only upload their own records'
      );
    });

    it('should validate input parameters', async () => {
      const zeroAddress = '0x0000000000000000000000000000000000000000';
      
      // Invalid patient address
      await expectRevert(
        ehrRegistry.uploadEHR(
          zeroAddress,
          dataHash,
          recordType,
          { from: patient1 }
        ),
        'Invalid patient address'
      );

      // Empty data hash
      await expectRevert(
        ehrRegistry.uploadEHR(
          patient1,
          "",
          recordType,
          { from: patient1 }
        ),
        'Data hash cannot be empty'
      );

      // Empty record type
      await expectRevert(
        ehrRegistry.uploadEHR(
          patient1,
          dataHash,
          "",
          { from: patient1 }
        ),
        'Record type cannot be empty'
      );
    });

    it('should not allow non-doctors or non-patients to upload', async () => {
      await expectRevert(
        ehrRegistry.uploadEHR(
          patient1,
          dataHash,
          recordType,
          { from: nonUser }
        ),
        'Caller is not a doctor or patient'
      );
    });
  });

  describe('Consent Management', () => {
    it('should allow patient to grant consent to doctor', async () => {
      const purpose = "Treatment and diagnosis";
      
      const receipt = await ehrRegistry.grantConsent(doctor1, purpose, { from: patient1 });

      expectEvent(receipt, 'ConsentGranted', {
        patient: patient1,
        doctor: doctor1,
        purpose: purpose
      });

      const hasAccess = await ehrRegistry.hasAccessToPatient(patient1, doctor1);
      expect(hasAccess).to.be.true;
    });

    it('should allow patient to revoke consent from doctor', async () => {
      // Grant consent first
      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
      
      const receipt = await ehrRegistry.revokeConsent(doctor1, { from: patient1 });

      expectEvent(receipt, 'ConsentRevoked', {
        patient: patient1,
        doctor: doctor1
      });

      const hasAccess = await ehrRegistry.hasAccessToPatient(patient1, doctor1);
      expect(hasAccess).to.be.false;
    });

    it('should not allow granting consent to non-doctor', async () => {
      await expectRevert(
        ehrRegistry.grantConsent(nonUser, "Test purpose", { from: patient1 }),
        'Address is not a registered doctor'
      );
    });

    it('should not allow granting consent to zero address', async () => {
      const zeroAddress = '0x0000000000000000000000000000000000000000';
      
      await expectRevert(
        ehrRegistry.grantConsent(zeroAddress, "Test purpose", { from: patient1 }),
        'Invalid doctor address'
      );
    });

    it('should not allow empty purpose for consent', async () => {
      await expectRevert(
        ehrRegistry.grantConsent(doctor1, "", { from: patient1 }),
        'Purpose cannot be empty'
      );
    });

    it('should not allow duplicate consent', async () => {
      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
      
      await expectRevert(
        ehrRegistry.grantConsent(doctor1, "Another treatment", { from: patient1 }),
        'Consent already granted'
      );
    });

    it('should not allow revoking non-existent consent', async () => {
      await expectRevert(
        ehrRegistry.revokeConsent(doctor1, { from: patient1 }),
        'Consent not active'
      );
    });

    it('should not allow non-patients to grant/revoke consent', async () => {
      await expectRevert(
        ehrRegistry.grantConsent(doctor1, "Test", { from: doctor2 }),
        'Caller is not a patient'
      );

      await expectRevert(
        ehrRegistry.revokeConsent(doctor1, { from: doctor2 }),
        'Caller is not a patient'
      );
    });
  });

  describe('EHR Access', () => {
    const dataHash = "QmTestHash123456789";
    const recordType = "diagnosis";

    beforeEach(async () => {
      // Upload an EHR record
      await ehrRegistry.uploadEHR(
        patient1,
        dataHash,
        recordType,
        { from: patient1 }
      );
    });

    it('should allow patient to access their own records', async () => {
      const retrievedHash = await ehrRegistry.accessEHR(1, "view", { from: patient1 });
      expect(retrievedHash).to.equal(dataHash);
    });

    it('should allow doctor with consent to access patient records', async () => {
      // Grant consent
      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
      
      const receipt = await ehrRegistry.accessEHR(1, "view", { from: doctor1 });
      expect(receipt).to.equal(dataHash);
    });

    it('should not allow doctor without consent to access records', async () => {
      await expectRevert(
        ehrRegistry.accessEHR(1, "view", { from: doctor1 }),
        'Access denied: insufficient permissions'
      );
    });

    it('should not allow access to non-existent records', async () => {
      await expectRevert(
        ehrRegistry.accessEHR(999, "view", { from: patient1 }),
        'Invalid record ID'
      );
    });

    it('should not allow access to inactive records', async () => {
      // Deactivate the record
      await ehrRegistry.deactivateEHRRecord(1, { from: patient1 });
      
      await expectRevert(
        ehrRegistry.accessEHR(1, "view", { from: patient1 }),
        'Record is not active'
      );
    });

    it('should require non-empty action', async () => {
      await expectRevert(
        ehrRegistry.accessEHR(1, "", { from: patient1 }),
        'Action cannot be empty'
      );
    });

    it('should emit access event', async () => {
      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
      
      const receipt = await ehrRegistry.accessEHR(1, "download", { from: doctor1 });
      
      expectEvent(receipt, 'EHRAccessed', {
        recordId: '1',
        accessor: doctor1,
        patient: patient1,
        action: 'download'
      });
    });
  });

  describe('EHR Record Management', () => {
    const dataHash = "QmTestHash123456789";
    const newDataHash = "QmNewHash987654321";
    const recordType = "diagnosis";

    beforeEach(async () => {
      await ehrRegistry.uploadEHR(
        patient1,
        dataHash,
        recordType,
        { from: patient1 }
      );
    });

    it('should allow record uploader to update EHR data hash', async () => {
      const receipt = await ehrRegistry.updateEHRRecord(1, newDataHash, { from: patient1 });

      expectEvent(receipt, 'EHRRecordUpdated', {
        recordId: '1',
        newDataHash: newDataHash,
        updatedBy: patient1
      });

      const record = await ehrRegistry.getEHRRecord(1);
      expect(record.dataHash).to.equal(newDataHash);
    });

    it('should allow patient to update their records uploaded by doctor', async () => {
      // Doctor uploads with consent
      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
      await ehrRegistry.uploadEHR(
        patient1,
        "QmDoctorHash",
        "prescription",
        { from: doctor1 }
      );

      // Patient should be able to update
      await ehrRegistry.updateEHRRecord(2, newDataHash, { from: patient1 });

      const record = await ehrRegistry.getEHRRecord(2);
      expect(record.dataHash).to.equal(newDataHash);
    });

    it('should not allow unauthorized users to update records', async () => {
      await expectRevert(
        ehrRegistry.updateEHRRecord(1, newDataHash, { from: doctor1 }),
        'Only uploader or patient can update record'
      );
    });

    it('should allow patient to deactivate their own records', async () => {
      const receipt = await ehrRegistry.deactivateEHRRecord(1, { from: patient1 });

      expectEvent(receipt, 'EHRRecordDeactivated', {
        recordId: '1',
        deactivatedBy: patient1
      });

      const record = await ehrRegistry.getEHRRecord(1);
      expect(record.isActive).to.be.false;
    });

    it('should allow admin to deactivate any record', async () => {
      const receipt = await ehrRegistry.deactivateEHRRecord(1, { from: admin });

      expectEvent(receipt, 'EHRRecordDeactivated', {
        recordId: '1',
        deactivatedBy: admin
      });
    });

    it('should not allow unauthorized deactivation', async () => {
      await expectRevert(
        ehrRegistry.deactivateEHRRecord(1, { from: doctor1 }),
        'Only patient or admin can deactivate record'
      );
    });

    it('should not allow deactivating already inactive record', async () => {
      await ehrRegistry.deactivateEHRRecord(1, { from: patient1 });
      
      await expectRevert(
        ehrRegistry.deactivateEHRRecord(1, { from: patient1 }),
        'Record already inactive'
      );
    });
  });

  describe('Query Functions', () => {
    beforeEach(async () => {
      // Create multiple EHR records
      await ehrRegistry.uploadEHR(
        patient1,
        "QmHash1",
        "diagnosis",
        { from: patient1 }
      );

      await ehrRegistry.uploadEHR(
        patient1,
        "QmHash2",
        "prescription",
        { from: patient1 }
      );

      await ehrRegistry.uploadEHR(
        patient2,
        "QmHash3",
        "lab_result",
        { from: patient2 }
      );

      // Grant some consents
      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
      await ehrRegistry.grantConsent(doctor2, "Consultation", { from: patient2 });
    });

    it('should get EHR record details with proper access control', async () => {
      const record = await ehrRegistry.getEHRRecord(1, { from: patient1 });
      
      expect(record.recordId.toString()).to.equal('1');
      expect(record.patientAddress).to.equal(patient1);
      expect(record.dataHash).to.equal('QmHash1');
      expect(record.recordType).to.equal('diagnosis');
      expect(record.isActive).to.be.true;
    });

    it('should not allow unauthorized access to record details', async () => {
      await expectRevert(
        ehrRegistry.getEHRRecord(1, { from: doctor2 }),
        'Access denied: insufficient permissions'
      );
    });

    it('should get patient records with proper access control', async () => {
      const records = await ehrRegistry.getPatientRecords(patient1, { from: patient1 });
      expect(records.length).to.equal(2);
      expect(records[0].toString()).to.equal('1');
      expect(records[1].toString()).to.equal('2');
    });

    it('should allow doctor with consent to get patient records', async () => {
      const records = await ehrRegistry.getPatientRecords(patient1, { from: doctor1 });
      expect(records.length).to.equal(2);
    });

    it('should not allow unauthorized access to patient records', async () => {
      await expectRevert(
        ehrRegistry.getPatientRecords(patient1, { from: doctor2 }),
        'Access denied: insufficient permissions'
      );
    });

    it('should get consent status', async () => {
      const consent = await ehrRegistry.getConsentStatus(patient1, doctor1);
      
      expect(consent.patient).to.equal(patient1);
      expect(consent.doctor).to.equal(doctor1);
      expect(consent.isActive).to.be.true;
      expect(consent.purpose).to.equal('Treatment');
    });

    it('should get consented doctors for patient', async () => {
      const doctors = await ehrRegistry.getPatientConsentedDoctors(patient1, { from: patient1 });
      expect(doctors.length).to.equal(1);
      expect(doctors[0]).to.equal(doctor1);
    });

    it('should get consented patients for doctor', async () => {
      const patients = await ehrRegistry.getDoctorConsentedPatients(doctor1, { from: doctor1 });
      expect(patients.length).to.equal(1);
      expect(patients[0]).to.equal(patient1);
    });

    it('should not allow unauthorized access to consent lists', async () => {
      await expectRevert(
        ehrRegistry.getPatientConsentedDoctors(patient1, { from: doctor2 }),
        'Access denied'
      );

      await expectRevert(
        ehrRegistry.getDoctorConsentedPatients(doctor1, { from: doctor2 }),
        'Access denied'
      );
    });
  });

  describe('Access Logging', () => {
    beforeEach(async () => {
      await ehrRegistry.uploadEHR(
        patient1,
        "QmTestHash",
        "diagnosis",
        { from: patient1 }
      );

      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
    });

    it('should log EHR access', async () => {
      await ehrRegistry.accessEHR(1, "view", { from: doctor1 });
      
      const accessLogs = await ehrRegistry.getPatientAccessLogs(patient1, { from: patient1 });
      expect(accessLogs.length).to.be.greaterThan(0);
    });

    it('should get access log details', async () => {
      await ehrRegistry.accessEHR(1, "download", { from: doctor1 });
      
      const accessLogs = await ehrRegistry.getPatientAccessLogs(patient1, { from: patient1 });
      const logId = accessLogs[accessLogs.length - 1]; // Get latest log
      
      const log = await ehrRegistry.getAccessLog(logId);
      expect(log.accessor).to.equal(doctor1);
      expect(log.recordId.toString()).to.equal('1');
      expect(log.action).to.equal('download');
    });

    it('should not allow unauthorized access to logs', async () => {
      await expectRevert(
        ehrRegistry.getPatientAccessLogs(patient1, { from: doctor2 }),
        'Access denied'
      );
    });
  });

  describe('Access Control Integration', () => {
    it('should respect pause functionality', async () => {
      await ehrRegistry.emergencyPause({ from: admin });

      await expectRevert(
        ehrRegistry.uploadEHR(
          patient1,
          "QmTestHash",
          "diagnosis",
          { from: patient1 }
        ),
        'Pausable: paused'
      );
    });

    it('should allow admin to access all records', async () => {
      await ehrRegistry.uploadEHR(
        patient1,
        "QmTestHash",
        "diagnosis",
        { from: patient1 }
      );

      const record = await ehrRegistry.getEHRRecord(1, { from: admin });
      expect(record.patientAddress).to.equal(patient1);
    });
  });

  describe('Consent Cleanup', () => {
    it('should properly clean up consent lists on revocation', async () => {
      // Grant multiple consents
      await ehrRegistry.grantConsent(doctor1, "Treatment", { from: patient1 });
      await ehrRegistry.grantConsent(doctor2, "Consultation", { from: patient1 });

      let doctors = await ehrRegistry.getPatientConsentedDoctors(patient1, { from: patient1 });
      expect(doctors.length).to.equal(2);

      // Revoke one consent
      await ehrRegistry.revokeConsent(doctor1, { from: patient1 });

      doctors = await ehrRegistry.getPatientConsentedDoctors(patient1, { from: patient1 });
      expect(doctors.length).to.equal(1);
      expect(doctors[0]).to.equal(doctor2);

      const patients = await ehrRegistry.getDoctorConsentedPatients(doctor2, { from: doctor2 });
      expect(patients.length).to.equal(1);
      expect(patients[0]).to.equal(patient1);
    });
  });
});