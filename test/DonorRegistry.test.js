const { expect } = require('chai');
const { BN, expectEvent, expectRevert, time } = require('@openzeppelin/test-helpers');

const DonorRegistry = artifacts.require('DonorRegistry');

contract('DonorRegistry', (accounts) => {
  let donorRegistry;
  const admin = accounts[0];
  const donor1 = accounts[1];
  const donor2 = accounts[2];
  const donor3 = accounts[3];
  const nonUser = accounts[4];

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

  beforeEach(async () => {
    donorRegistry = await DonorRegistry.new(admin, { from: admin });
  });

  describe('Deployment', () => {
    it('should set the correct admin', async () => {
      const isAdmin = await donorRegistry.isAdmin(admin);
      expect(isAdmin).to.be.true;
    });

    it('should initialize with zero donors', async () => {
      const totalDonors = await donorRegistry.getTotalDonors();
      expect(totalDonors.toString()).to.equal('0');
    });
  });

  describe('Donor Registration', () => {
    const donorName = "John Doe";
    const donorAge = 35;
    const bloodType = BloodType.O_POS;
    const organs = [OrganType.HEART, OrganType.LIVER];
    const medicalHash = "QmHash123456789";

    it('should allow valid donor registration', async () => {
      const receipt = await donorRegistry.registerDonor(
        donorName,
        donorAge,
        bloodType,
        organs,
        medicalHash,
        { from: donor1 }
      );

      expectEvent(receipt, 'DonorRegistered', {
        donorId: '1',
        donorAddress: donor1,
        name: donorName,
        bloodType: bloodType.toString()
      });

      const totalDonors = await donorRegistry.getTotalDonors();
      expect(totalDonors.toString()).to.equal('1');
    });

    it('should store donor information correctly', async () => {
      await donorRegistry.registerDonor(
        donorName,
        donorAge,
        bloodType,
        organs,
        medicalHash,
        { from: donor1 }
      );

      const donor = await donorRegistry.getDonor(1);
      expect(donor.id.toString()).to.equal('1');
      expect(donor.walletAddress).to.equal(donor1);
      expect(donor.name).to.equal(donorName);
      expect(donor.age.toString()).to.equal(donorAge.toString());
      expect(donor.bloodType.toString()).to.equal(bloodType.toString());
      expect(donor.medicalHistoryHash).to.equal(medicalHash);
      expect(donor.status.toString()).to.equal(DonorStatus.PENDING.toString());
    });

    it('should not allow duplicate registrations', async () => {
      await donorRegistry.registerDonor(
        donorName,
        donorAge,
        bloodType,
        organs,
        medicalHash,
        { from: donor1 }
      );

      await expectRevert(
        donorRegistry.registerDonor(
          "Jane Doe",
          30,
          BloodType.A_POS,
          [OrganType.KIDNEY],
          "QmAnotherHash",
          { from: donor1 }
        ),
        'Donor already registered'
      );
    });

    it('should validate input parameters', async () => {
      // Empty name
      await expectRevert(
        donorRegistry.registerDonor(
          "",
          donorAge,
          bloodType,
          organs,
          medicalHash,
          { from: donor1 }
        ),
        'Name cannot be empty'
      );

      // Invalid age (too young)
      await expectRevert(
        donorRegistry.registerDonor(
          donorName,
          17,
          bloodType,
          organs,
          medicalHash,
          { from: donor1 }
        ),
        'Age must be between 18 and 70'
      );

      // Invalid age (too old)
      await expectRevert(
        donorRegistry.registerDonor(
          donorName,
          71,
          bloodType,
          organs,
          medicalHash,
          { from: donor1 }
        ),
        'Age must be between 18 and 70'
      );

      // Empty organs array
      await expectRevert(
        donorRegistry.registerDonor(
          donorName,
          donorAge,
          bloodType,
          [],
          medicalHash,
          { from: donor1 }
        ),
        'Must pledge at least one organ'
      );

      // Empty medical hash
      await expectRevert(
        donorRegistry.registerDonor(
          donorName,
          donorAge,
          bloodType,
          organs,
          "",
          { from: donor1 }
        ),
        'Medical history hash required'
      );
    });
  });

  describe('Donor Verification', () => {
    beforeEach(async () => {
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_POS,
        [OrganType.HEART, OrganType.LIVER],
        "QmHash123",
        { from: donor1 }
      );
    });

    it('should allow admin to verify donor', async () => {
      const receipt = await donorRegistry.verifyDonor(1, { from: admin });

      expectEvent(receipt, 'DonorVerified', {
        donorId: '1',
        verifiedBy: admin
      });

      expectEvent(receipt, 'DonorStatusUpdated', {
        donorId: '1',
        oldStatus: DonorStatus.PENDING.toString(),
        newStatus: DonorStatus.VERIFIED.toString()
      });

      const donor = await donorRegistry.getDonor(1);
      expect(donor.status.toString()).to.equal(DonorStatus.VERIFIED.toString());
      expect(donor.verifiedBy).to.equal(admin);
    });

    it('should not allow non-admin to verify donor', async () => {
      await expectRevert(
        donorRegistry.verifyDonor(1, { from: donor2 }),
        'Caller is not an admin'
      );
    });

    it('should not allow verifying invalid donor ID', async () => {
      await expectRevert(
        donorRegistry.verifyDonor(999, { from: admin }),
        'Invalid donor ID'
      );
    });

    it('should not allow verifying already verified donor', async () => {
      await donorRegistry.verifyDonor(1, { from: admin });
      
      await expectRevert(
        donorRegistry.verifyDonor(1, { from: admin }),
        'Donor not in pending status'
      );
    });
  });

  describe('Donor Activation', () => {
    beforeEach(async () => {
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_POS,
        [OrganType.HEART],
        "QmHash123",
        { from: donor1 }
      );
      await donorRegistry.verifyDonor(1, { from: admin });
    });

    it('should allow admin to activate verified donor', async () => {
      const receipt = await donorRegistry.activateDonor(1, { from: admin });

      expectEvent(receipt, 'DonorStatusUpdated', {
        donorId: '1',
        oldStatus: DonorStatus.VERIFIED.toString(),
        newStatus: DonorStatus.ACTIVE.toString()
      });

      const donor = await donorRegistry.getDonor(1);
      expect(donor.status.toString()).to.equal(DonorStatus.ACTIVE.toString());
    });

    it('should not allow activating unverified donor', async () => {
      // Register another donor
      await donorRegistry.registerDonor(
        "Jane Doe",
        30,
        BloodType.A_POS,
        [OrganType.KIDNEY],
        "QmHash456",
        { from: donor2 }
      );

      await expectRevert(
        donorRegistry.activateDonor(2, { from: admin }),
        'Donor must be verified first'
      );
    });
  });

  describe('Donor Revocation', () => {
    beforeEach(async () => {
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_POS,
        [OrganType.HEART],
        "QmHash123",
        { from: donor1 }
      );
      await donorRegistry.verifyDonor(1, { from: admin });
      await donorRegistry.activateDonor(1, { from: admin });
    });

    it('should allow donor to revoke themselves', async () => {
      const receipt = await donorRegistry.revokeDonor(1, { from: donor1 });

      expectEvent(receipt, 'DonorRevoked', {
        donorId: '1',
        revokedBy: donor1
      });

      const donor = await donorRegistry.getDonor(1);
      expect(donor.status.toString()).to.equal(DonorStatus.REVOKED.toString());
    });

    it('should allow admin to revoke donor', async () => {
      const receipt = await donorRegistry.revokeDonor(1, { from: admin });

      expectEvent(receipt, 'DonorRevoked', {
        donorId: '1',
        revokedBy: admin
      });

      const donor = await donorRegistry.getDonor(1);
      expect(donor.status.toString()).to.equal(DonorStatus.REVOKED.toString());
    });

    it('should not allow non-authorized to revoke donor', async () => {
      await expectRevert(
        donorRegistry.revokeDonor(1, { from: donor2 }),
        'Only donor or admin can revoke'
      );
    });

    it('should not allow revoking already revoked donor', async () => {
      await donorRegistry.revokeDonor(1, { from: donor1 });
      
      await expectRevert(
        donorRegistry.revokeDonor(1, { from: admin }),
        'Donor already revoked'
      );
    });
  });

  describe('Donor Queries', () => {
    beforeEach(async () => {
      // Register multiple donors
      await donorRegistry.registerDonor(
        "John Doe",
        35,
        BloodType.O_POS,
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

      await donorRegistry.registerDonor(
        "Bob Johnson",
        42,
        BloodType.O_POS,
        [OrganType.LUNGS],
        "QmHash3",
        { from: donor3 }
      );

      // Verify and activate first donor
      await donorRegistry.verifyDonor(1, { from: admin });
      await donorRegistry.activateDonor(1, { from: admin });
      
      // Verify and activate third donor
      await donorRegistry.verifyDonor(3, { from: admin });
      await donorRegistry.activateDonor(3, { from: admin });
    });

    it('should get donor by address', async () => {
      const donorId = await donorRegistry.getDonorIdByAddress(donor1);
      expect(donorId.toString()).to.equal('1');

      const nonExistentId = await donorRegistry.getDonorIdByAddress(nonUser);
      expect(nonExistentId.toString()).to.equal('0');
    });

    it('should check if address is registered', async () => {
      const isRegistered1 = await donorRegistry.isDonorRegistered(donor1);
      const isRegistered2 = await donorRegistry.isDonorRegistered(nonUser);
      
      expect(isRegistered1).to.be.true;
      expect(isRegistered2).to.be.false;
    });

    it('should get active donors by blood type', async () => {
      const oPosActiveDonors = await donorRegistry.getActiveDonorsByBloodType(BloodType.O_POS);
      expect(oPosActiveDonors.length).to.equal(2);
      expect(oPosActiveDonors[0].toString()).to.equal('1');
      expect(oPosActiveDonors[1].toString()).to.equal('3');

      const aPosActiveDonors = await donorRegistry.getActiveDonorsByBloodType(BloodType.A_POS);
      expect(aPosActiveDonors.length).to.equal(0); // donor2 is not active
    });

    it('should get active donors by organ type', async () => {
      const heartDonors = await donorRegistry.getActiveDonorsByOrgan(OrganType.HEART);
      expect(heartDonors.length).to.equal(1);
      expect(heartDonors[0].toString()).to.equal('1');

      const lungsDonors = await donorRegistry.getActiveDonorsByOrgan(OrganType.LUNGS);
      expect(lungsDonors.length).to.equal(1);
      expect(lungsDonors[0].toString()).to.equal('3');

      const kidneyDonors = await donorRegistry.getActiveDonorsByOrgan(OrganType.KIDNEY);
      expect(kidneyDonors.length).to.equal(0); // donor2 is not active
    });

    it('should get donors by status', async () => {
      const pendingDonors = await donorRegistry.getDonorsByStatus(DonorStatus.PENDING);
      expect(pendingDonors.length).to.equal(1);
      expect(pendingDonors[0].toString()).to.equal('2');

      const activeDonors = await donorRegistry.getDonorsByStatus(DonorStatus.ACTIVE);
      expect(activeDonors.length).to.equal(2);
    });

    it('should get donor organs', async () => {
      const organs = await donorRegistry.getDonorOrgans(1);
      expect(organs.length).to.equal(2);
      expect(organs[0].toString()).to.equal(OrganType.HEART.toString());
      expect(organs[1].toString()).to.equal(OrganType.LIVER.toString());
    });
  });

  describe('Access Control Integration', () => {
    it('should respect pause functionality', async () => {
      await donorRegistry.emergencyPause({ from: admin });

      await expectRevert(
        donorRegistry.registerDonor(
          "Test Donor",
          30,
          BloodType.O_POS,
          [OrganType.HEART],
          "QmTestHash",
          { from: donor1 }
        ),
        'Pausable: paused'
      );
    });

    it('should allow resuming after unpause', async () => {
      await donorRegistry.emergencyPause({ from: admin });
      await donorRegistry.emergencyUnpause({ from: admin });

      // Should work after unpausing
      await donorRegistry.registerDonor(
        "Test Donor",
        30,
        BloodType.O_POS,
        [OrganType.HEART],
        "QmTestHash",
        { from: donor1 }
      );

      const totalDonors = await donorRegistry.getTotalDonors();
      expect(totalDonors.toString()).to.equal('1');
    });
  });
});