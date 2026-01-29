const { expect } = require('chai');
const { BN, expectEvent, expectRevert, time } = require('@openzeppelin/test-helpers');

const AccessControl = artifacts.require('MedLinkAccessControl');
const DonorRegistry = artifacts.require('DonorRegistry');
const OrganAllocation = artifacts.require('OrganAllocation');

contract('OrganAllocation', (accounts) => {
  let accessControl;
  let donorRegistry;
  let organAllocation;
  
  const admin = accounts[0];
  const doctor1 = accounts[1];
  const patient1 = accounts[2];
  const patient2 = accounts[3];
  const donor1 = accounts[4];
  const donor2 = accounts[5];

  // Enum values
  const BloodType = {
    A_POS: 0, A_NEG: 1, B_POS: 2, B_NEG: 3,
    O_POS: 4, O_NEG: 5, AB_POS: 6, AB_NEG: 7
  };

  const OrganType = {
    HEART: 0, LIVER: 1, KIDNEY: 2, LUNGS: 3, PANCREAS: 4
  };

  const DonorStatus = {
    PENDING: 0, VERIFIED: 1, ACTIVE: 2, REVOKED: 3
  };

  const Urgency = {
    LOW: 0, MEDIUM: 1, HIGH: 2, CRITICAL: 3
  };

  const AllocationStatus = {
    PENDING: 0, MATCHED: 1, APPROVED: 2, COMPLETED: 3, CANCELLED: 4
  };

  beforeEach(async () => {
    accessControl = await AccessControl.new(admin, { from: admin });
    donorRegistry = await DonorRegistry.new(admin, { from: admin });
    organAllocation = await OrganAllocation.new(admin, donorRegistry.address, { from: admin });
    
    // Grant roles
    await accessControl.grantDoctorRole(doctor1, { from: admin });
    await accessControl.grantPatientRole(patient1, { from: admin });
    await accessControl.grantPatientRole(patient2, { from: admin });
    
    // Grant patient role to donors for testing
    await organAllocation.grantPatientRole(donor1, { from: admin });
    await organAllocation.grantPatientRole(donor2, { from: admin });
  });

  describe('Deployment', () => {
    it('should set the correct admin and donor registry', async () => {
      const isAdmin = await organAllocation.isAdmin(admin);
      expect(isAdmin).to.be.true;
      
      const registryAddress = await organAllocation.donorRegistry();
      expect(registryAddress).to.equal(donorRegistry.address);
    });

    it('should initialize with zero requests', async () => {
      const totalRequests = await organAllocation.getTotalRequests();
      expect(totalRequests.toString()).to.equal('0');
    });
  });

  describe('Organ Request Creation', () => {
    it('should allow patient to create organ request', async () => {
      const receipt = await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.HIGH,
        BloodType.O_POS,
        "Urgent heart transplant needed",
        { from: patient1 }
      );

      expectEvent(receipt, 'RequestCreated', {
        requestId: '1',
        patientAddress: patient1,
        organType: OrganType.HEART.toString(),
        urgency: Urgency.HIGH.toString()
      });

      const totalRequests = await organAllocation.getTotalRequests();
      expect(totalRequests.toString()).to.equal('1');
    });

    it('should store request information correctly', async () => {
      await organAllocation.createOrganRequest(
        OrganType.KIDNEY,
        Urgency.MEDIUM,
        BloodType.A_POS,
        "Kidney transplant required",
        { from: patient1 }
      );

      const request = await organAllocation.getOrganRequest(1);
      expect(request.id.toString()).to.equal('1');
      expect(request.patientAddress).to.equal(patient1);
      expect(request.organType.toString()).to.equal(OrganType.KIDNEY.toString());
      expect(request.urgency.toString()).to.equal(Urgency.MEDIUM.toString());
      expect(request.bloodType.toString()).to.equal(BloodType.A_POS.toString());
      expect(request.status.toString()).to.equal(AllocationStatus.PENDING.toString());
      expect(request.medicalNotes).to.equal("Kidney transplant required");
    });

    it('should not allow empty medical notes', async () => {
      await expectRevert(
        organAllocation.createOrganRequest(
          OrganType.HEART,
          Urgency.HIGH,
          BloodType.O_POS,
          "",
          { from: patient1 }
        ),
        'Medical notes required'
      );
    });

    it('should not allow non-patients to create requests', async () => {
      await expectRevert(
        organAllocation.createOrganRequest(
          OrganType.HEART,
          Urgency.HIGH,
          BloodType.O_POS,
          "Test request",
          { from: doctor1 }
        ),
        'Caller is not a patient'
      );
    });
  });

  describe('Donor Compatibility', () => {
    beforeEach(async () => {
      // Register some donors
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_NEG, // Universal donor
        [OrganType.HEART, OrganType.LIVER],
        "QmHash1",
        { from: donor1 }
      );

      await donorRegistry.registerDonor(
        "Jane Smith",
        28,
        BloodType.A_POS,
        [OrganType.KIDNEY],
        "QmHash2",
        { from: donor2 }
      );

      // Verify and activate donors
      await donorRegistry.verifyDonor(1, { from: admin });
      await donorRegistry.activateDonor(1, { from: admin });
      await donorRegistry.verifyDonor(2, { from: admin });
      await donorRegistry.activateDonor(2, { from: admin });
    });

    it('should check blood type compatibility correctly', async () => {
      // O- is universal donor
      const isCompatible1 = await organAllocation.isBloodTypeCompatible(
        BloodType.O_NEG, 
        BloodType.A_POS
      );
      expect(isCompatible1).to.be.true;

      // A+ can only donate to A+ and AB+
      const isCompatible2 = await organAllocation.isBloodTypeCompatible(
        BloodType.A_POS, 
        BloodType.B_POS
      );
      expect(isCompatible2).to.be.false;

      // Same blood type should be compatible
      const isCompatible3 = await organAllocation.isBloodTypeCompatible(
        BloodType.A_POS, 
        BloodType.A_POS
      );
      expect(isCompatible3).to.be.true;
    });

    it('should find compatible donors', async () => {
      // Create request for A+ blood type (O- donor should be compatible)
      await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.HIGH,
        BloodType.A_POS,
        "Need heart transplant",
        { from: patient1 }
      );

      const compatibleDonors = await organAllocation.findCompatibleDonors(1);
      expect(compatibleDonors.length).to.be.greaterThan(0);
      expect(compatibleDonors[0].donorId.toString()).to.equal('1');
      expect(compatibleDonors[0].isCompatible).to.be.true;
    });

    it('should not find incompatible donors', async () => {
      // Create request for kidney from A+ blood type patient
      await organAllocation.createOrganRequest(
        OrganType.KIDNEY,
        Urgency.MEDIUM,
        BloodType.B_POS,
        "Need kidney transplant",
        { from: patient1 }
      );

      const compatibleDonors = await organAllocation.findCompatibleDonors(1);
      
      // Should find O- donor but not A+ donor for B+ recipient
      const hasOneg = compatibleDonors.some(donor => 
        donor.donorId.toString() === '1' && donor.isCompatible
      );
      expect(hasOneg).to.be.true;
    });
  });

  describe('Donor Matching', () => {
    beforeEach(async () => {
      // Register and activate donor
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_NEG,
        [OrganType.HEART],
        "QmHash1",
        { from: donor1 }
      );
      await donorRegistry.verifyDonor(1, { from: admin });
      await donorRegistry.activateDonor(1, { from: admin });

      // Create organ request
      await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.CRITICAL,
        BloodType.A_POS,
        "Critical heart transplant needed",
        { from: patient1 }
      );
    });

    it('should allow admin to match compatible donor to request', async () => {
      const receipt = await organAllocation.matchDonorToRequest(1, 1, { from: admin });

      expectEvent(receipt, 'OrganMatched', {
        requestId: '1',
        donorId: '1'
      });

      expectEvent(receipt, 'RequestStatusUpdated', {
        requestId: '1',
        oldStatus: AllocationStatus.PENDING.toString(),
        newStatus: AllocationStatus.MATCHED.toString()
      });

      const request = await organAllocation.getOrganRequest(1);
      expect(request.status.toString()).to.equal(AllocationStatus.MATCHED.toString());
      expect(request.matchedDonorId.toString()).to.equal('1');
    });

    it('should not allow non-admin to match donors', async () => {
      await expectRevert(
        organAllocation.matchDonorToRequest(1, 1, { from: patient1 }),
        'Caller is not an admin'
      );
    });

    it('should not allow matching incompatible blood types', async () => {
      // Register AB+ donor (can only donate to AB+)
      await donorRegistry.registerDonor(
        "Jane Smith",
        30,
        BloodType.AB_POS,
        [OrganType.LIVER],
        "QmHash2",
        { from: donor2 }
      );
      await donorRegistry.verifyDonor(2, { from: admin });
      await donorRegistry.activateDonor(2, { from: admin });

      // Create request for B+ patient
      await organAllocation.createOrganRequest(
        OrganType.LIVER,
        Urgency.HIGH,
        BloodType.B_POS,
        "Liver transplant needed",
        { from: patient2 }
      );

      await expectRevert(
        organAllocation.matchDonorToRequest(2, 2, { from: admin }),
        'Blood type incompatible'
      );
    });

    it('should not allow matching wrong organ type', async () => {
      // Try to match heart donor to kidney request
      await organAllocation.createOrganRequest(
        OrganType.KIDNEY,
        Urgency.HIGH,
        BloodType.A_POS,
        "Kidney transplant needed",
        { from: patient2 }
      );

      await expectRevert(
        organAllocation.matchDonorToRequest(2, 1, { from: admin }),
        'Donor does not have the required organ'
      );
    });
  });

  describe('Allocation Approval', () => {
    beforeEach(async () => {
      // Setup donor and request
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_NEG,
        [OrganType.HEART],
        "QmHash1",
        { from: donor1 }
      );
      await donorRegistry.verifyDonor(1, { from: admin });
      await donorRegistry.activateDonor(1, { from: admin });

      await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.CRITICAL,
        BloodType.A_POS,
        "Critical heart transplant needed",
        { from: patient1 }
      );

      await organAllocation.matchDonorToRequest(1, 1, { from: admin });
    });

    it('should allow admin to approve matched allocation', async () => {
      const receipt = await organAllocation.approveAllocation(1, { from: admin });

      expectEvent(receipt, 'AllocationApproved', {
        requestId: '1',
        approvedBy: admin
      });

      const request = await organAllocation.getOrganRequest(1);
      expect(request.status.toString()).to.equal(AllocationStatus.APPROVED.toString());
    });

    it('should not allow approving unmatched request', async () => {
      // Create another request that's not matched
      await organAllocation.createOrganRequest(
        OrganType.KIDNEY,
        Urgency.HIGH,
        BloodType.B_POS,
        "Kidney needed",
        { from: patient2 }
      );

      await expectRevert(
        organAllocation.approveAllocation(2, { from: admin }),
        'Request must be matched first'
      );
    });

    it('should not allow non-admin to approve allocation', async () => {
      await expectRevert(
        organAllocation.approveAllocation(1, { from: patient1 }),
        'Caller is not an admin'
      );
    });
  });

  describe('Allocation Completion', () => {
    beforeEach(async () => {
      // Setup complete workflow
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_NEG,
        [OrganType.HEART],
        "QmHash1",
        { from: donor1 }
      );
      await donorRegistry.verifyDonor(1, { from: admin });
      await donorRegistry.activateDonor(1, { from: admin });

      await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.CRITICAL,
        BloodType.A_POS,
        "Critical heart transplant needed",
        { from: patient1 }
      );

      await organAllocation.matchDonorToRequest(1, 1, { from: admin });
      await organAllocation.approveAllocation(1, { from: admin });
    });

    it('should allow admin to complete approved allocation', async () => {
      const receipt = await organAllocation.completeAllocation(1, { from: admin });

      expectEvent(receipt, 'AllocationCompleted', {
        requestId: '1',
        donorId: '1'
      });

      const request = await organAllocation.getOrganRequest(1);
      expect(request.status.toString()).to.equal(AllocationStatus.COMPLETED.toString());
    });

    it('should not allow completing unapproved allocation', async () => {
      // Create and match but don't approve
      await organAllocation.createOrganRequest(
        OrganType.KIDNEY,
        Urgency.HIGH,
        BloodType.B_POS,
        "Kidney needed",
        { from: patient2 }
      );

      await expectRevert(
        organAllocation.completeAllocation(2, { from: admin }),
        'Request must be approved first'
      );
    });
  });

  describe('Allocation Cancellation', () => {
    beforeEach(async () => {
      await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.HIGH,
        BloodType.A_POS,
        "Heart transplant needed",
        { from: patient1 }
      );
    });

    it('should allow patient to cancel their own request', async () => {
      const receipt = await organAllocation.cancelAllocation(
        1, 
        "Patient condition improved", 
        { from: patient1 }
      );

      expectEvent(receipt, 'AllocationCancelled', {
        requestId: '1',
        cancelledBy: patient1,
        reason: "Patient condition improved"
      });

      const request = await organAllocation.getOrganRequest(1);
      expect(request.status.toString()).to.equal(AllocationStatus.CANCELLED.toString());
    });

    it('should allow admin to cancel any request', async () => {
      const receipt = await organAllocation.cancelAllocation(
        1, 
        "Medical reasons", 
        { from: admin }
      );

      expectEvent(receipt, 'AllocationCancelled', {
        requestId: '1',
        cancelledBy: admin,
        reason: "Medical reasons"
      });
    });

    it('should not allow other patients to cancel request', async () => {
      await expectRevert(
        organAllocation.cancelAllocation(1, "test", { from: patient2 }),
        'Only patient or admin can cancel'
      );
    });

    it('should require cancellation reason', async () => {
      await expectRevert(
        organAllocation.cancelAllocation(1, "", { from: patient1 }),
        'Reason required'
      );
    });
  });

  describe('Query Functions', () => {
    beforeEach(async () => {
      // Create multiple requests
      await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.CRITICAL,
        BloodType.A_POS,
        "Heart needed urgently",
        { from: patient1 }
      );

      await organAllocation.createOrganRequest(
        OrganType.KIDNEY,
        Urgency.MEDIUM,
        BloodType.B_POS,
        "Kidney transplant",
        { from: patient1 }
      );

      await organAllocation.createOrganRequest(
        OrganType.HEART,
        Urgency.LOW,
        BloodType.O_POS,
        "Heart transplant",
        { from: patient2 }
      );
    });

    it('should get patient requests', async () => {
      const patient1Requests = await organAllocation.getPatientRequests(patient1);
      expect(patient1Requests.length).to.equal(2);
      expect(patient1Requests[0].toString()).to.equal('1');
      expect(patient1Requests[1].toString()).to.equal('2');

      const patient2Requests = await organAllocation.getPatientRequests(patient2);
      expect(patient2Requests.length).to.equal(1);
      expect(patient2Requests[0].toString()).to.equal('3');
    });

    it('should get requests by organ type', async () => {
      const heartRequests = await organAllocation.getRequestsByOrgan(OrganType.HEART);
      expect(heartRequests.length).to.equal(2);

      const kidneyRequests = await organAllocation.getRequestsByOrgan(OrganType.KIDNEY);
      expect(kidneyRequests.length).to.equal(1);
    });

    it('should get requests by urgency', async () => {
      const criticalRequests = await organAllocation.getRequestsByUrgency(Urgency.CRITICAL);
      expect(criticalRequests.length).to.equal(1);

      const mediumRequests = await organAllocation.getRequestsByUrgency(Urgency.MEDIUM);
      expect(mediumRequests.length).to.equal(1);

      const lowRequests = await organAllocation.getRequestsByUrgency(Urgency.LOW);
      expect(lowRequests.length).to.equal(1);
    });
  });

  describe('Access Control Integration', () => {
    it('should respect pause functionality', async () => {
      await organAllocation.emergencyPause({ from: admin });

      await expectRevert(
        organAllocation.createOrganRequest(
          OrganType.HEART,
          Urgency.HIGH,
          BloodType.A_POS,
          "Test request",
          { from: patient1 }
        ),
        'Pausable: paused'
      );
    });
  });
});