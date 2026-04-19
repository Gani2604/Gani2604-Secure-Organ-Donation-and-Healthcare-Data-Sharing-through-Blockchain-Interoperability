// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "@openzeppelin/contracts/access/AccessControl.sol";
import "@openzeppelin/contracts/security/Pausable.sol";
import "@openzeppelin/contracts/security/ReentrancyGuard.sol";

/**
 * @title AccessControl Contract for MedLink
 * @dev Manages role-based access control for the MedLink ecosystem
 * @notice This contract defines three main roles: ADMIN, DOCTOR, and PATIENT
 */
contract MedLinkAccessControl is AccessControl, Pausable, ReentrancyGuard {
    // Role definitions
    bytes32 public constant ADMIN_ROLE = keccak256("ADMIN_ROLE");
    bytes32 public constant DOCTOR_ROLE = keccak256("DOCTOR_ROLE");
    bytes32 public constant PATIENT_ROLE = keccak256("PATIENT_ROLE");

    // Role counters
    uint256 private adminCount;
    uint256 private doctorCount;
    uint256 private patientCount;

    // Events
    event RoleGranted(
        bytes32 indexed role,
        address indexed account,
        address indexed grantedBy,
        uint256 timestamp,
        string roleName
    );
    
    event RoleRevoked(
        bytes32 indexed role,
        address indexed account,
        address indexed revokedBy,
        uint256 timestamp,
        string roleName
    );
    
    event EmergencyPause(address indexed admin, uint256 timestamp);
    event EmergencyUnpause(address indexed admin, uint256 timestamp);

    /**
     * @dev Constructor sets up the initial admin role
     * @param _admin Address of the initial admin
     */
    constructor(address _admin) {
        require(_admin != address(0), "Admin address cannot be zero");
        
        _grantRole(DEFAULT_ADMIN_ROLE, _admin);
        _grantRole(ADMIN_ROLE, _admin);
        adminCount = 1;
        
        // Set admin role as the admin of other roles
        _setRoleAdmin(DOCTOR_ROLE, ADMIN_ROLE);
        _setRoleAdmin(PATIENT_ROLE, ADMIN_ROLE);
    }

    /**
     * @dev Modifier to check if caller is an admin
     */
    modifier onlyAdmin() {
        require(hasRole(ADMIN_ROLE, msg.sender), "Caller is not an admin");
        _;
    }

    /**
     * @dev Modifier to check if caller is a doctor
     */
    modifier onlyDoctor() {
        require(hasRole(DOCTOR_ROLE, msg.sender), "Caller is not a doctor");
        _;
    }

    /**
     * @dev Modifier to check if caller is a patient
     */
    modifier onlyPatient() {
        require(hasRole(PATIENT_ROLE, msg.sender), "Caller is not a patient");
        _;
    }

    /**
     * @dev Modifier to check if caller is either a doctor or patient
     */
    modifier onlyDoctorOrPatient() {
        require(
            hasRole(DOCTOR_ROLE, msg.sender) || hasRole(PATIENT_ROLE, msg.sender),
            "Caller is not a doctor or patient"
        );
        _;
    }

    /**
     * @dev Grant admin role to an account
     * @param account Address to grant admin role to
     */
    function grantAdminRole(address account) external onlyAdmin {
        require(account != address(0), "Account address cannot be zero");
        if (!hasRole(ADMIN_ROLE, account)) {
            grantRole(ADMIN_ROLE, account);
            adminCount++;
            emit RoleGranted(ADMIN_ROLE, account, msg.sender, block.timestamp, "ADMIN");
        }
    }

    /**
     * @dev Grant doctor role to an account
     * @param account Address to grant doctor role to
     */
    function grantDoctorRole(address account) external onlyAdmin {
        require(account != address(0), "Account address cannot be zero");
        if (!hasRole(DOCTOR_ROLE, account)) {
            grantRole(DOCTOR_ROLE, account);
            doctorCount++;
            emit RoleGranted(DOCTOR_ROLE, account, msg.sender, block.timestamp, "DOCTOR");
        }
    }

    /**
     * @dev Grant patient role to an account
     * @param account Address to grant patient role to
     */
    function grantPatientRole(address account) external onlyAdmin {
        require(account != address(0), "Account address cannot be zero");
        if (!hasRole(PATIENT_ROLE, account)) {
            grantRole(PATIENT_ROLE, account);
            patientCount++;
            emit RoleGranted(PATIENT_ROLE, account, msg.sender, block.timestamp, "PATIENT");
        }
    }

    /**
     * @dev Revoke admin role from an account
     * @param account Address to revoke admin role from
     */
    function revokeAdminRole(address account) external onlyAdmin {
        require(account != address(0), "Account address cannot be zero");
        require(account != msg.sender, "Cannot revoke own admin role");
        if (hasRole(ADMIN_ROLE, account)) {
            revokeRole(ADMIN_ROLE, account);
            adminCount--;
            emit RoleRevoked(ADMIN_ROLE, account, msg.sender, block.timestamp, "ADMIN");
        }
    }

    /**
     * @dev Revoke doctor role from an account
     * @param account Address to revoke doctor role from
     */
    function revokeDoctorRole(address account) external onlyAdmin {
        require(account != address(0), "Account address cannot be zero");
        if (hasRole(DOCTOR_ROLE, account)) {
            revokeRole(DOCTOR_ROLE, account);
            doctorCount--;
            emit RoleRevoked(DOCTOR_ROLE, account, msg.sender, block.timestamp, "DOCTOR");
        }
    }

    /**
     * @dev Revoke patient role from an account
     * @param account Address to revoke patient role from
     */
    function revokePatientRole(address account) external onlyAdmin {
        require(account != address(0), "Account address cannot be zero");
        if (hasRole(PATIENT_ROLE, account)) {
            revokeRole(PATIENT_ROLE, account);
            patientCount--;
            emit RoleRevoked(PATIENT_ROLE, account, msg.sender, block.timestamp, "PATIENT");
        }
    }

    /**
     * @dev Pause the contract in case of emergency
     */
    function emergencyPause() external onlyAdmin {
        _pause();
        emit EmergencyPause(msg.sender, block.timestamp);
    }

    /**
     * @dev Unpause the contract
     */
    function emergencyUnpause() external onlyAdmin {
        _unpause();
        emit EmergencyUnpause(msg.sender, block.timestamp);
    }

    /**
     * @dev Check if an account has admin role
     * @param account Address to check
     * @return bool True if account has admin role
     */
    function isAdmin(address account) external view returns (bool) {
        return hasRole(ADMIN_ROLE, account);
    }

    /**
     * @dev Check if an account has doctor role
     * @param account Address to check
     * @return bool True if account has doctor role
     */
    function isDoctor(address account) external view returns (bool) {
        return hasRole(DOCTOR_ROLE, account);
    }

    /**
     * @dev Check if an account has patient role
     * @param account Address to check
     * @return bool True if account has patient role
     */
    function isPatient(address account) external view returns (bool) {
        return hasRole(PATIENT_ROLE, account);
    }

    /**
     * @dev Get total number of admins
     * @return uint256 Number of admins
     */
    function getAdminCount() external view returns (uint256) {
        return adminCount;
    }

    /**
     * @dev Get total number of doctors
     * @return uint256 Number of doctors
     */
    function getDoctorCount() external view returns (uint256) {
        return doctorCount;
    }

    /**
     * @dev Get total number of patients
     * @return uint256 Number of patients
     */
    function getPatientCount() external view returns (uint256) {
        return patientCount;
    }
}