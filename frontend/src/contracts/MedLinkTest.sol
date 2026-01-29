// MedLink Medical Records Smart Contract
// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

contract MedLink {
    // Patient Record Structure
    struct PatientRecord {
        uint256 id;
        string name;
        uint256 age;
        string bloodType;
        string medicalHistory;
        address patientAddress;
        uint256 timestamp;
        bool exists;
    }
    
    // Organ Donation Structure
    struct OrganDonation {
        uint256 id;
        string organType;
        string medicalConditions;
        address donorAddress;
        uint256 timestamp;
        bool isActive;
    }
    
    // State variables
    mapping(uint256 => PatientRecord) public patientRecords;
    mapping(address => uint256) public addressToPatientId;
    mapping(uint256 => OrganDonation) public organDonations;
    mapping(address => bool) public authorizedDoctors;
    
    uint256 public patientCount = 0;
    uint256 public donationCount = 0;
    address public admin;
    
    // Events
    event PatientRecordCreated(uint256 indexed patientId, address indexed patient, string name);
    event OrganDonationRegistered(uint256 indexed donationId, address indexed donor, string organType);
    event DoctorAuthorized(address indexed doctor);
    event DoctorRevoked(address indexed doctor);
    
    // Constructor
    constructor() {
        admin = msg.sender;
        authorizedDoctors[msg.sender] = true;
    }
    
    // Modifiers
    modifier onlyAdmin() {
        require(msg.sender == admin, "Only admin can perform this action");
        _;
    }
    
    modifier onlyAuthorizedDoctor() {
        require(authorizedDoctors[msg.sender], "Only authorized doctors can perform this action");
        _;
    }
    
    // Patient Record Functions
    function createPatientRecord(string memory _name, uint256 _age, string memory _bloodType) 
        external returns (uint256) {
        patientCount++;
        uint256 patientId = patientCount;
        
        patientRecords[patientId] = PatientRecord({
            id: patientId,
            name: _name,
            age: _age,
            bloodType: _bloodType,
            medicalHistory: "",
            patientAddress: msg.sender,
            timestamp: block.timestamp,
            exists: true
        });
        
        addressToPatientId[msg.sender] = patientId;
        
        emit PatientRecordCreated(patientId, msg.sender, _name);
        
        return patientId;
    }
    
    function getPatientRecord(uint256 _patientId) 
        external view returns (PatientRecord memory) {
        require(patientRecords[_patientId].exists, "Patient record does not exist");
        return patientRecords[_patientId];
    }
    
    function updateMedicalHistory(uint256 _patientId, string memory _medicalHistory) 
        external {
        require(patientRecords[_patientId].exists, "Patient record does not exist");
        require(
            patientRecords[_patientId].patientAddress == msg.sender || 
            authorizedDoctors[msg.sender], 
            "Only patient or authorized doctor can update record"
        );
        
        patientRecords[_patientId].medicalHistory = _medicalHistory;
    }
    
    // Organ Donation Functions
    function registerOrganDonation(string memory _organType, string memory _medicalConditions) 
        external returns (uint256) {
        donationCount++;
        uint256 donationId = donationCount;
        
        organDonations[donationId] = OrganDonation({
            id: donationId,
            organType: _organType,
            medicalConditions: _medicalConditions,
            donorAddress: msg.sender,
            timestamp: block.timestamp,
            isActive: true
        });
        
        emit OrganDonationRegistered(donationId, msg.sender, _organType);
        
        return donationId;
    }
    
    function getOrganDonation(uint256 _donationId) 
        external view returns (OrganDonation memory) {
        require(organDonations[_donationId].donorAddress != address(0), "Donation record does not exist");
        return organDonations[_donationId];
    }
    
    // Doctor Management Functions
    function authorizeDoctor(address _doctor) external onlyAdmin {
        authorizedDoctors[_doctor] = true;
        emit DoctorAuthorized(_doctor);
    }
    
    function revokeDoctor(address _doctor) external onlyAdmin {
        authorizedDoctors[_doctor] = false;
        emit DoctorRevoked(_doctor);
    }
    
    function isDoctorAuthorized(address _doctor) external view returns (bool) {
        return authorizedDoctors[_doctor];
    }
    
    // Utility Functions
    function getPatientIdByAddress(address _patientAddress) external view returns (uint256) {
        return addressToPatientId[_patientAddress];
    }
    
    function getTotalPatients() external view returns (uint256) {
        return patientCount;
    }
    
    function getTotalDonations() external view returns (uint256) {
        return donationCount;
    }
}