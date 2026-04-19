// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./AccessControl.sol";

/**
 * @title EHRRegistry Contract for MedLink
 * @dev Manages Electronic Health Records with consent-based access control
 * @notice This contract handles EHR data storage, consent management, and access control
 */
contract EHRRegistry is MedLinkAccessControl {
    // Structs
    struct EHRRecord {
        uint256 recordId;
        address patientAddress;
        string dataHash; // IPFS hash or SHA256
        address uploadedBy;
        uint256 timestamp;
        string recordType; // "diagnosis", "prescription", "lab_result", etc.
        bool isActive;
        mapping(address => bool) accessList; // doctors with access
    }

    struct ConsentRecord {
        address patient;
        address doctor;
        uint256 grantedTimestamp;
        uint256 revokedTimestamp;
        bool isActive;
        string purpose; // reason for access
    }

    struct AccessLog {
        address accessor;
        uint256 recordId;
        uint256 timestamp;
        string action; // "view", "download", "share"
    }

    // State variables
    uint256 private recordCounter;
    uint256 private accessLogCounter;
    
    mapping(uint256 => EHRRecord) public ehrRecords;
    mapping(address => uint256[]) public patientRecords; // patient => recordIds[]
    mapping(address => mapping(address => ConsentRecord)) public consents; // patient => doctor => consent
    mapping(address => address[]) public patientConsentedDoctors; // patient => doctors[]
    mapping(address => address[]) public doctorConsentedPatients; // doctor => patients[]
    mapping(uint256 => AccessLog) public accessLogs;
    mapping(address => uint256[]) public patientAccessLogs; // patient => logIds[]

    // Events
    event EHRUploaded(
        uint256 indexed recordId,
        address indexed patientAddress,
        address indexed uploadedBy,
        string dataHash,
        string recordType,
        uint256 timestamp
    );
    
    event ConsentGranted(
        address indexed patient,
        address indexed doctor,
        uint256 timestamp,
        string purpose
    );
    
    event ConsentRevoked(
        address indexed patient,
        address indexed doctor,
        uint256 timestamp
    );
    
    event EHRAccessed(
        uint256 indexed recordId,
        address indexed accessor,
        address indexed patient,
        string action
    );

    event EHRRecordDeactivated(
        uint256 indexed recordId,
        address indexed deactivatedBy
    );

    event EHRRecordUpdated(
        uint256 indexed recordId,
        string newDataHash,
        address indexed updatedBy
    );

    /**
     * @dev Constructor
     * @param _admin Address of the initial admin
     */
    constructor(address _admin) MedLinkAccessControl(_admin) {
        recordCounter = 0;
        accessLogCounter = 0;
    }

    /**
     * @dev Upload EHR record (patients and doctors only)
     * @param _patientAddress Address of the patient
     * @param _dataHash IPFS hash or SHA256 of the EHR data
     * @param _recordType Type of the record
     */
    function uploadEHR(
        address _patientAddress,
        string memory _dataHash,
        string memory _recordType
    ) external onlyDoctorOrPatient whenNotPaused nonReentrant {
        require(_patientAddress != address(0), "Invalid patient address");
        require(bytes(_dataHash).length > 0, "Data hash cannot be empty");
        require(bytes(_recordType).length > 0, "Record type cannot be empty");
        
        // If doctor is uploading, check consent
        if (hasRole(DOCTOR_ROLE, msg.sender)) {
            require(
                consents[_patientAddress][msg.sender].isActive,
                "Doctor does not have consent to upload"
            );
        } else {
            // If patient is uploading, must be their own record
            require(
                _patientAddress == msg.sender,
                "Patients can only upload their own records"
            );
        }

        recordCounter++;
        uint256 recordId = recordCounter;

        EHRRecord storage newRecord = ehrRecords[recordId];
        newRecord.recordId = recordId;
        newRecord.patientAddress = _patientAddress;
        newRecord.dataHash = _dataHash;
        newRecord.uploadedBy = msg.sender;
        newRecord.timestamp = block.timestamp;
        newRecord.recordType = _recordType;
        newRecord.isActive = true;

        // Update patient records mapping
        patientRecords[_patientAddress].push(recordId);

        // Log the access
        _logAccess(msg.sender, recordId, "upload");

        emit EHRUploaded(
            recordId,
            _patientAddress,
            msg.sender,
            _dataHash,
            _recordType,
            block.timestamp
        );
    }

    /**
     * @dev Grant consent to a doctor
     * @param _doctor Address of the doctor
     * @param _purpose Purpose of granting access
     */
    function grantConsent(
        address _doctor,
        string memory _purpose
    ) external onlyPatient whenNotPaused {
        require(_doctor != address(0), "Invalid doctor address");
        require(hasRole(DOCTOR_ROLE, _doctor), "Address is not a registered doctor");
        require(bytes(_purpose).length > 0, "Purpose cannot be empty");
        require(!consents[msg.sender][_doctor].isActive, "Consent already granted");

        ConsentRecord storage consent = consents[msg.sender][_doctor];
        consent.patient = msg.sender;
        consent.doctor = _doctor;
        consent.grantedTimestamp = block.timestamp;
        consent.isActive = true;
        consent.purpose = _purpose;

        // Update mappings
        patientConsentedDoctors[msg.sender].push(_doctor);
        doctorConsentedPatients[_doctor].push(msg.sender);

        emit ConsentGranted(msg.sender, _doctor, block.timestamp, _purpose);
    }

    /**
     * @dev Revoke consent from a doctor
     * @param _doctor Address of the doctor
     */
    function revokeConsent(address _doctor) external onlyPatient whenNotPaused {
        require(_doctor != address(0), "Invalid doctor address");
        require(consents[msg.sender][_doctor].isActive, "Consent not active");

        ConsentRecord storage consent = consents[msg.sender][_doctor];
        consent.isActive = false;
        consent.revokedTimestamp = block.timestamp;

        // Remove from consented doctors list
        _removeFromConsentedDoctors(msg.sender, _doctor);
        _removeFromConsentedPatients(_doctor, msg.sender);

        emit ConsentRevoked(msg.sender, _doctor, block.timestamp);
    }

    /**
     * @dev Access EHR record (with proper consent)
     * @param _recordId ID of the EHR record
     * @param _action Action being performed
     * @return string Data hash of the record
     */
    function accessEHR(
        uint256 _recordId,
        string memory _action
    ) external onlyDoctorOrPatient whenNotPaused nonReentrant returns (string memory) {
        require(_recordId > 0 && _recordId <= recordCounter, "Invalid record ID");
        require(bytes(_action).length > 0, "Action cannot be empty");

        EHRRecord storage record = ehrRecords[_recordId];
        require(record.isActive, "Record is not active");

        // Check access permissions
        bool hasAccess = false;
        
        if (msg.sender == record.patientAddress) {
            // Patient can always access their own records
            hasAccess = true;
        } else if (hasRole(DOCTOR_ROLE, msg.sender)) {
            // Doctor needs consent
            hasAccess = consents[record.patientAddress][msg.sender].isActive;
        }

        require(hasAccess, "Access denied: insufficient permissions");

        // Log the access
        _logAccess(msg.sender, _recordId, _action);

        emit EHRAccessed(_recordId, msg.sender, record.patientAddress, _action);

        return record.dataHash;
    }

    /**
     * @dev Update EHR record data hash (original uploader only)
     * @param _recordId ID of the record to update
     * @param _newDataHash New IPFS hash or SHA256
     */
    function updateEHRRecord(
        uint256 _recordId,
        string memory _newDataHash
    ) external onlyDoctorOrPatient whenNotPaused {
        require(_recordId > 0 && _recordId <= recordCounter, "Invalid record ID");
        require(bytes(_newDataHash).length > 0, "Data hash cannot be empty");

        EHRRecord storage record = ehrRecords[_recordId];
        require(record.isActive, "Record is not active");
        require(
            msg.sender == record.uploadedBy || msg.sender == record.patientAddress,
            "Only uploader or patient can update record"
        );

        record.dataHash = _newDataHash;

        // Log the access
        _logAccess(msg.sender, _recordId, "update");

        emit EHRRecordUpdated(_recordId, _newDataHash, msg.sender);
    }

    /**
     * @dev Deactivate EHR record (patient or admin only)
     * @param _recordId ID of the record to deactivate
     */
    function deactivateEHRRecord(uint256 _recordId) external whenNotPaused {
        require(_recordId > 0 && _recordId <= recordCounter, "Invalid record ID");

        EHRRecord storage record = ehrRecords[_recordId];
        require(record.isActive, "Record already inactive");
        require(
            msg.sender == record.patientAddress || hasRole(ADMIN_ROLE, msg.sender),
            "Only patient or admin can deactivate record"
        );

        record.isActive = false;

        emit EHRRecordDeactivated(_recordId, msg.sender);
    }

    /**
     * @dev Get EHR record details (with access control)
     * @param _recordId ID of the record
     * @return recordId Record ID
     * @return patientAddress Patient address
     * @return dataHash Data hash
     * @return uploadedBy Address that uploaded
     * @return timestamp Upload timestamp
     * @return recordType Type of record
     * @return isActive Whether record is active
     */
    function getEHRRecord(uint256 _recordId) external view returns (
        uint256 recordId,
        address patientAddress,
        string memory dataHash,
        address uploadedBy,
        uint256 timestamp,
        string memory recordType,
        bool isActive
    ) {
        require(_recordId > 0 && _recordId <= recordCounter, "Invalid record ID");

        EHRRecord storage record = ehrRecords[_recordId];
        
        // Check access permissions
        bool hasAccess = false;
        
        if (msg.sender == record.patientAddress) {
            hasAccess = true;
        } else if (hasRole(DOCTOR_ROLE, msg.sender)) {
            hasAccess = consents[record.patientAddress][msg.sender].isActive;
        } else if (hasRole(ADMIN_ROLE, msg.sender)) {
            hasAccess = true;
        }

        require(hasAccess, "Access denied: insufficient permissions");

        return (
            record.recordId,
            record.patientAddress,
            record.dataHash,
            record.uploadedBy,
            record.timestamp,
            record.recordType,
            record.isActive
        );
    }

    /**
     * @dev Get patient's EHR records
     * @param _patientAddress Address of the patient
     * @return uint256[] Array of record IDs
     */
    function getPatientRecords(address _patientAddress) external view returns (uint256[] memory) {
        require(_patientAddress != address(0), "Invalid patient address");
        
        // Check access permissions
        bool hasAccess = false;
        
        if (msg.sender == _patientAddress) {
            hasAccess = true;
        } else if (hasRole(DOCTOR_ROLE, msg.sender)) {
            hasAccess = consents[_patientAddress][msg.sender].isActive;
        } else if (hasRole(ADMIN_ROLE, msg.sender)) {
            hasAccess = true;
        }

        require(hasAccess, "Access denied: insufficient permissions");

        return patientRecords[_patientAddress];
    }

    /**
     * @dev Get consent status between patient and doctor
     * @param _patient Address of the patient
     * @param _doctor Address of the doctor
     * @return patient Patient address
     * @return doctor Doctor address
     * @return grantedTimestamp When consent was granted
     * @return revokedTimestamp When consent was revoked
     * @return isActive Whether consent is active
     * @return purpose Purpose of consent
     */
    function getConsentStatus(
        address _patient,
        address _doctor
    ) external view returns (
        address patient,
        address doctor,
        uint256 grantedTimestamp,
        uint256 revokedTimestamp,
        bool isActive,
        string memory purpose
    ) {
        ConsentRecord storage consent = consents[_patient][_doctor];
        return (
            consent.patient,
            consent.doctor,
            consent.grantedTimestamp,
            consent.revokedTimestamp,
            consent.isActive,
            consent.purpose
        );
    }

    /**
     * @dev Get doctors with consent from a patient
     * @param _patient Address of the patient
     * @return address[] Array of doctor addresses
     */
    function getPatientConsentedDoctors(address _patient) external view returns (address[] memory) {
        require(
            msg.sender == _patient || hasRole(ADMIN_ROLE, msg.sender),
            "Access denied"
        );
        return patientConsentedDoctors[_patient];
    }

    /**
     * @dev Get patients who granted consent to a doctor
     * @param _doctor Address of the doctor
     * @return address[] Array of patient addresses
     */
    function getDoctorConsentedPatients(address _doctor) external view returns (address[] memory) {
        require(
            msg.sender == _doctor || hasRole(ADMIN_ROLE, msg.sender),
            "Access denied"
        );
        return doctorConsentedPatients[_doctor];
    }

    /**
     * @dev Get access logs for a patient
     * @param _patient Address of the patient
     * @return uint256[] Array of access log IDs
     */
    function getPatientAccessLogs(address _patient) external view returns (uint256[] memory) {
        require(
            msg.sender == _patient || hasRole(ADMIN_ROLE, msg.sender),
            "Access denied"
        );
        return patientAccessLogs[_patient];
    }

    /**
     * @dev Get access log details
     * @param _logId ID of the access log
     * @return accessor Address that accessed the record
     * @return recordId Record ID that was accessed
     * @return timestamp Access timestamp
     * @return action Action performed
     */
    function getAccessLog(uint256 _logId) external view returns (
        address accessor,
        uint256 recordId,
        uint256 timestamp,
        string memory action
    ) {
        require(_logId > 0 && _logId <= accessLogCounter, "Invalid log ID");
        
        AccessLog storage log = accessLogs[_logId];
        return (
            log.accessor,
            log.recordId,
            log.timestamp,
            log.action
        );
    }

    /**
     * @dev Get total number of EHR records
     * @return uint256 Total record count
     */
    function getTotalRecords() external view returns (uint256) {
        return recordCounter;
    }

    /**
     * @dev Check if doctor has access to patient records
     * @param _patient Address of the patient
     * @param _doctor Address of the doctor
     * @return bool True if doctor has active consent
     */
    function hasAccessToPatient(address _patient, address _doctor) external view returns (bool) {
        return consents[_patient][_doctor].isActive;
    }

    /**
     * @dev Internal function to log access
     * @param _accessor Address accessing the record
     * @param _recordId ID of the record
     * @param _action Action being performed
     */
    function _logAccess(address _accessor, uint256 _recordId, string memory _action) private {
        accessLogCounter++;
        
        AccessLog storage log = accessLogs[accessLogCounter];
        log.accessor = _accessor;
        log.recordId = _recordId;
        log.timestamp = block.timestamp;
        log.action = _action;

        // Add to patient's access logs
        address patient = ehrRecords[_recordId].patientAddress;
        patientAccessLogs[patient].push(accessLogCounter);
    }

    /**
     * @dev Remove doctor from patient's consented doctors list
     * @param _patient Address of the patient
     * @param _doctor Address of the doctor
     */
    function _removeFromConsentedDoctors(address _patient, address _doctor) private {
        address[] storage doctors = patientConsentedDoctors[_patient];
        for (uint256 i = 0; i < doctors.length; i++) {
            if (doctors[i] == _doctor) {
                doctors[i] = doctors[doctors.length - 1];
                doctors.pop();
                break;
            }
        }
    }

    /**
     * @dev Remove patient from doctor's consented patients list
     * @param _doctor Address of the doctor
     * @param _patient Address of the patient
     */
    function _removeFromConsentedPatients(address _doctor, address _patient) private {
        address[] storage patients = doctorConsentedPatients[_doctor];
        for (uint256 i = 0; i < patients.length; i++) {
            if (patients[i] == _patient) {
                patients[i] = patients[patients.length - 1];
                patients.pop();
                break;
            }
        }
    }
}