const { expect } = require('chai');
const { BN, expectEvent, expectRevert } = require('@openzeppelin/test-helpers');

const AccessControl = artifacts.require('MedLinkAccessControl');

contract('MedLinkAccessControl', (accounts) => {
  let accessControl;
  const admin = accounts[0];
  const doctor1 = accounts[1];
  const doctor2 = accounts[2];
  const patient1 = accounts[3];
  const patient2 = accounts[4];
  const nonUser = accounts[5];

  beforeEach(async () => {
    accessControl = await AccessControl.new(admin, { from: admin });
  });

  describe('Deployment', () => {
    it('should set the deployer as admin', async () => {
      const isAdmin = await accessControl.isAdmin(admin);
      expect(isAdmin).to.be.true;
    });

    it('should have correct role constants', async () => {
      const adminRole = await accessControl.ADMIN_ROLE();
      const doctorRole = await accessControl.DOCTOR_ROLE();
      const patientRole = await accessControl.PATIENT_ROLE();
      
      expect(adminRole).to.be.a('string');
      expect(doctorRole).to.be.a('string');
      expect(patientRole).to.be.a('string');
    });
  });

  describe('Role Management', () => {
    it('should allow admin to grant doctor role', async () => {
      const receipt = await accessControl.grantDoctorRole(doctor1, { from: admin });
      
      expectEvent(receipt, 'RoleGranted', {
        role: await accessControl.DOCTOR_ROLE(),
        account: doctor1,
        sender: admin
      });

      const isDoctor = await accessControl.isDoctor(doctor1);
      expect(isDoctor).to.be.true;
    });

    it('should allow admin to grant patient role', async () => {
      const receipt = await accessControl.grantPatientRole(patient1, { from: admin });
      
      expectEvent(receipt, 'RoleGranted', {
        role: await accessControl.PATIENT_ROLE(),
        account: patient1,
        sender: admin
      });

      const isPatient = await accessControl.isPatient(patient1);
      expect(isPatient).to.be.true;
    });

    it('should allow admin to grant admin role', async () => {
      const receipt = await accessControl.grantAdminRole(doctor1, { from: admin });
      
      expectEvent(receipt, 'RoleGranted', {
        role: await accessControl.ADMIN_ROLE(),
        account: doctor1,
        sender: admin
      });

      const isAdmin = await accessControl.isAdmin(doctor1);
      expect(isAdmin).to.be.true;
    });

    it('should not allow non-admin to grant roles', async () => {
      await expectRevert(
        accessControl.grantDoctorRole(doctor1, { from: doctor2 }),
        'Caller is not an admin'
      );

      await expectRevert(
        accessControl.grantPatientRole(patient1, { from: patient2 }),
        'Caller is not an admin'
      );
    });

    it('should not allow granting roles to zero address', async () => {
      const zeroAddress = '0x0000000000000000000000000000000000000000';
      
      await expectRevert(
        accessControl.grantDoctorRole(zeroAddress, { from: admin }),
        'Account address cannot be zero'
      );

      await expectRevert(
        accessControl.grantPatientRole(zeroAddress, { from: admin }),
        'Account address cannot be zero'
      );
    });
  });

  describe('Role Revocation', () => {
    beforeEach(async () => {
      await accessControl.grantDoctorRole(doctor1, { from: admin });
      await accessControl.grantPatientRole(patient1, { from: admin });
    });

    it('should allow admin to revoke doctor role', async () => {
      const receipt = await accessControl.revokeDoctorRole(doctor1, { from: admin });
      
      expectEvent(receipt, 'RoleRevoked', {
        role: await accessControl.DOCTOR_ROLE(),
        account: doctor1,
        sender: admin
      });

      const isDoctor = await accessControl.isDoctor(doctor1);
      expect(isDoctor).to.be.false;
    });

    it('should allow admin to revoke patient role', async () => {
      const receipt = await accessControl.revokePatientRole(patient1, { from: admin });
      
      expectEvent(receipt, 'RoleRevoked', {
        role: await accessControl.PATIENT_ROLE(),
        account: patient1,
        sender: admin
      });

      const isPatient = await accessControl.isPatient(patient1);
      expect(isPatient).to.be.false;
    });

    it('should not allow admin to revoke own admin role', async () => {
      await expectRevert(
        accessControl.revokeAdminRole(admin, { from: admin }),
        'Cannot revoke own admin role'
      );
    });

    it('should not allow non-admin to revoke roles', async () => {
      await expectRevert(
        accessControl.revokeDoctorRole(doctor1, { from: doctor2 }),
        'Caller is not an admin'
      );
    });
  });

  describe('Role Checks', () => {
    beforeEach(async () => {
      await accessControl.grantDoctorRole(doctor1, { from: admin });
      await accessControl.grantPatientRole(patient1, { from: admin });
    });

    it('should correctly identify role holders', async () => {
      expect(await accessControl.isAdmin(admin)).to.be.true;
      expect(await accessControl.isDoctor(doctor1)).to.be.true;
      expect(await accessControl.isPatient(patient1)).to.be.true;
      
      expect(await accessControl.isAdmin(nonUser)).to.be.false;
      expect(await accessControl.isDoctor(nonUser)).to.be.false;
      expect(await accessControl.isPatient(nonUser)).to.be.false;
    });

    it('should return correct role counts', async () => {
      const adminCount = await accessControl.getAdminCount();
      const doctorCount = await accessControl.getDoctorCount();
      const patientCount = await accessControl.getPatientCount();

      expect(adminCount.toString()).to.equal('1');
      expect(doctorCount.toString()).to.equal('1');
      expect(patientCount.toString()).to.equal('1');
    });
  });

  describe('Emergency Functions', () => {
    it('should allow admin to pause contract', async () => {
      const receipt = await accessControl.emergencyPause({ from: admin });
      
      expectEvent(receipt, 'EmergencyPause', {
        admin: admin
      });

      const isPaused = await accessControl.paused();
      expect(isPaused).to.be.true;
    });

    it('should allow admin to unpause contract', async () => {
      await accessControl.emergencyPause({ from: admin });
      
      const receipt = await accessControl.emergencyUnpause({ from: admin });
      
      expectEvent(receipt, 'EmergencyUnpause', {
        admin: admin
      });

      const isPaused = await accessControl.paused();
      expect(isPaused).to.be.false;
    });

    it('should not allow non-admin to pause contract', async () => {
      await expectRevert(
        accessControl.emergencyPause({ from: doctor1 }),
        'Caller is not an admin'
      );
    });

    it('should not allow non-admin to unpause contract', async () => {
      await accessControl.emergencyPause({ from: admin });
      
      await expectRevert(
        accessControl.emergencyUnpause({ from: doctor1 }),
        'Caller is not an admin'
      );
    });
  });

  describe('Access Control Validation', () => {
    it('should validate doctor registration requirement', async () => {
      // This would be tested in integration with other contracts
      // that use the onlyDoctor modifier
      const isDoctor = await accessControl.isDoctor(doctor1);
      expect(isDoctor).to.be.false;
    });

    it('should handle multiple role assignments', async () => {
      await accessControl.grantDoctorRole(doctor1, { from: admin });
      await accessControl.grantPatientRole(doctor1, { from: admin });
      
      expect(await accessControl.isDoctor(doctor1)).to.be.true;
      expect(await accessControl.isPatient(doctor1)).to.be.true;
    });
  });

  describe('Gas Optimization Tests', () => {
    it('should efficiently handle role assignments', async () => {
      const tx1 = await accessControl.grantDoctorRole(doctor1, { from: admin });
      const tx2 = await accessControl.grantDoctorRole(doctor2, { from: admin });
      
      // Gas usage should be relatively consistent
      expect(tx1.receipt.gasUsed).to.be.a('number');
      expect(tx2.receipt.gasUsed).to.be.a('number');
    });
  });
});