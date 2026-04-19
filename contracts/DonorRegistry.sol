// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./AccessControl.sol";

/**
 * @title DonorRegistry Contract for MedLink
 * @dev Manages donor registration, verification, and organ pledges
 * @notice This contract handles the complete donor lifecycle
 */
contract DonorRegistry is MedLinkAccessControl {
    // Enums
    enum BloodType { A_POS, A_NEG, B_POS, B_NEG, O_POS, O_NEG, AB_POS, AB_NEG }
    enum OrganType { HEART, LIVER, KIDNEY, LUNGS, PANCREAS }
    enum DonorStatus { PENDING, VERIFIED, ACTIVE, REVOKED }

    // Structs
    struct Donor {
        uint256 id;
        address walletAddress;
        string name;
        uint256 age;
        BloodType bloodType;
        OrganType[] organs;
        string medicalHistoryHash;
        DonorStatus status;
        uint256 timestamp;
        address verifiedBy;
    }

    // State variables
    uint256 private donorCounter;
    mapping(uint256 => Donor) public donors;
    mapping(address => uint256) public addressToDonorId;
    mapping(BloodType => uint256[]) public donorsByBloodType;
    mapping(OrganType => uint256[]) public donorsByOrgan;

    // Events
    event DonorRegistered(
        uint256 indexed donorId,
        address indexed donorAddress,
        string name,
        uint256 age,
        BloodType bloodType,
        OrganType[] organs,
        string medicalHistoryHash,
        uint256 timestamp
    );
    
    event DonorVerified(
        uint256 indexed donorId,
        address indexed verifiedBy,
        uint256 timestamp
    );
    
    event DonorRevoked(
        uint256 indexed donorId,
        address indexed revokedBy,
        uint256 timestamp
    );

    event DonorStatusUpdated(
        uint256 indexed donorId,
        DonorStatus oldStatus,
        DonorStatus newStatus
    );

    /**
     * @dev Constructor
     * @param _admin Address of the initial admin
     */
    constructor(address _admin) MedLinkAccessControl(_admin) {
        donorCounter = 0;
    }

    /**
     * @dev Register a new donor pledge
     * @param _name Name of the donor
     * @param _age Age of the donor
     * @param _bloodType Blood type of the donor
     * @param _organs Array of organs to donate
     * @param _medicalHistoryHash Hash of medical history (IPFS or SHA256)
     */
    function registerDonor(
        string memory _name,
        uint256 _age,
        BloodType _bloodType,
        OrganType[] memory _organs,
        string memory _medicalHistoryHash
    ) external whenNotPaused nonReentrant {
        require(bytes(_name).length > 0, "Name cannot be empty");
        require(_age >= 18 && _age <= 70, "Age must be between 18 and 70");
        require(_organs.length > 0, "Must pledge at least one organ");
        require(bytes(_medicalHistoryHash).length > 0, "Medical history hash required");
        // Allow same address to register multiple times with different organ donations

        donorCounter++;
        uint256 donorId = donorCounter;

        // Create new donor
        Donor storage newDonor = donors[donorId];
        newDonor.id = donorId;
        newDonor.walletAddress = msg.sender;
        newDonor.name = _name;
        newDonor.age = _age;
        newDonor.bloodType = _bloodType;
        newDonor.medicalHistoryHash = _medicalHistoryHash;
        newDonor.status = DonorStatus.PENDING;
        newDonor.timestamp = block.timestamp;

        // Add organs
        for (uint256 i = 0; i < _organs.length; i++) {
            newDonor.organs.push(_organs[i]);
            donorsByOrgan[_organs[i]].push(donorId);
        }

        // Update mappings
        addressToDonorId[msg.sender] = donorId;
        donorsByBloodType[_bloodType].push(donorId);

        emit DonorRegistered(
            donorId,
            msg.sender,
            _name,
            _age,
            _bloodType,
            _organs,
            _medicalHistoryHash,
            block.timestamp
        );
    }

    /**
     * @dev Verify a donor (admin only)
     * @param _donorId ID of the donor to verify
     */
    function verifyDonor(uint256 _donorId) external onlyAdmin whenNotPaused {
        require(_donorId > 0 && _donorId <= donorCounter, "Invalid donor ID");
        
        Donor storage donor = donors[_donorId];
        require(donor.status == DonorStatus.PENDING, "Donor not in pending status");

        DonorStatus oldStatus = donor.status;
        donor.status = DonorStatus.VERIFIED;
        donor.verifiedBy = msg.sender;

        emit DonorVerified(_donorId, msg.sender, block.timestamp);
        emit DonorStatusUpdated(_donorId, oldStatus, DonorStatus.VERIFIED);
    }

    /**
     * @dev Activate a verified donor (admin only)
     * @param _donorId ID of the donor to activate
     */
    function activateDonor(uint256 _donorId) external onlyAdmin whenNotPaused {
        require(_donorId > 0 && _donorId <= donorCounter, "Invalid donor ID");
        
        Donor storage donor = donors[_donorId];
        require(donor.status == DonorStatus.VERIFIED, "Donor must be verified first");

        DonorStatus oldStatus = donor.status;
        donor.status = DonorStatus.ACTIVE;

        emit DonorStatusUpdated(_donorId, oldStatus, DonorStatus.ACTIVE);
    }

    /**
     * @dev Revoke donor registration (admin or donor themselves)
     * @param _donorId ID of the donor to revoke
     */
    function revokeDonor(uint256 _donorId) external whenNotPaused {
        require(_donorId > 0 && _donorId <= donorCounter, "Invalid donor ID");
        
        Donor storage donor = donors[_donorId];
        require(donor.status != DonorStatus.REVOKED, "Donor already revoked");
        require(
            msg.sender == donor.walletAddress || hasRole(ADMIN_ROLE, msg.sender),
            "Only donor or admin can revoke"
        );

        DonorStatus oldStatus = donor.status;
        donor.status = DonorStatus.REVOKED;

        emit DonorRevoked(_donorId, msg.sender, block.timestamp);
        emit DonorStatusUpdated(_donorId, oldStatus, DonorStatus.REVOKED);
    }

    /**
     * @dev Get donor information by ID
     * @param _donorId ID of the donor
     * @return id Donor ID
     * @return walletAddress Donor wallet address
     * @return name Donor name
     * @return age Donor age
     * @return bloodType Donor blood type
     * @return organs Array of pledged organs
     * @return medicalHistoryHash Medical history hash
     * @return status Donor status
     * @return timestamp Registration timestamp
     * @return verifiedBy Address that verified the donor
     */
    function getDonor(uint256 _donorId) external view returns (
        uint256 id,
        address walletAddress,
        string memory name,
        uint256 age,
        BloodType bloodType,
        OrganType[] memory organs,
        string memory medicalHistoryHash,
        DonorStatus status,
        uint256 timestamp,
        address verifiedBy
    ) {
        require(_donorId > 0 && _donorId <= donorCounter, "Invalid donor ID");
        
        Donor storage donor = donors[_donorId];
        return (
            donor.id,
            donor.walletAddress,
            donor.name,
            donor.age,
            donor.bloodType,
            donor.organs,
            donor.medicalHistoryHash,
            donor.status,
            donor.timestamp,
            donor.verifiedBy
        );
    }

    /**
     * @dev Get donor ID by wallet address
     * @param _address Wallet address of the donor
     * @return uint256 Donor ID (0 if not registered)
     */
    function getDonorIdByAddress(address _address) external view returns (uint256) {
        return addressToDonorId[_address];
    }

    /**
     * @dev Get active donors by blood type
     * @param _bloodType Blood type to filter by
     * @return uint256[] Array of active donor IDs
     */
    function getActiveDonorsByBloodType(BloodType _bloodType) external view returns (uint256[] memory) {
        uint256[] memory allDonors = donorsByBloodType[_bloodType];
        uint256 activeCount = 0;

        // Count active donors
        for (uint256 i = 0; i < allDonors.length; i++) {
            if (donors[allDonors[i]].status == DonorStatus.ACTIVE) {
                activeCount++;
            }
        }

        // Create result array
        uint256[] memory activeDonors = new uint256[](activeCount);
        uint256 index = 0;
        
        for (uint256 i = 0; i < allDonors.length; i++) {
            if (donors[allDonors[i]].status == DonorStatus.ACTIVE) {
                activeDonors[index] = allDonors[i];
                index++;
            }
        }

        return activeDonors;
    }

    /**
     * @dev Get active donors by organ type
     * @param _organType Organ type to filter by
     * @return uint256[] Array of active donor IDs
     */
    function getActiveDonorsByOrgan(OrganType _organType) external view returns (uint256[] memory) {
        uint256[] memory allDonors = donorsByOrgan[_organType];
        uint256 activeCount = 0;

        // Count active donors
        for (uint256 i = 0; i < allDonors.length; i++) {
            if (donors[allDonors[i]].status == DonorStatus.ACTIVE) {
                activeCount++;
            }
        }

        // Create result array
        uint256[] memory activeDonors = new uint256[](activeCount);
        uint256 index = 0;
        
        for (uint256 i = 0; i < allDonors.length; i++) {
            if (donors[allDonors[i]].status == DonorStatus.ACTIVE) {
                activeDonors[index] = allDonors[i];
                index++;
            }
        }

        return activeDonors;
    }

    /**
     * @dev Get total number of registered donors
     * @return uint256 Total donor count
     */
    function getTotalDonors() external view returns (uint256) {
        return donorCounter;
    }

    /**
     * @dev Get donors by status
     * @param _status Status to filter by
     * @return uint256[] Array of donor IDs with the specified status
     */
    function getDonorsByStatus(DonorStatus _status) external view returns (uint256[] memory) {
        uint256 count = 0;

        // Count donors with specified status
        for (uint256 i = 1; i <= donorCounter; i++) {
            if (donors[i].status == _status) {
                count++;
            }
        }

        // Create result array
        uint256[] memory result = new uint256[](count);
        uint256 index = 0;
        
        for (uint256 i = 1; i <= donorCounter; i++) {
            if (donors[i].status == _status) {
                result[index] = i;
                index++;
            }
        }

        return result;
    }

    /**
     * @dev Check if an address is a registered donor
     * @param _address Address to check
     * @return bool True if registered
     */
    function isDonorRegistered(address _address) external view returns (bool) {
        return addressToDonorId[_address] != 0;
    }

    /**
     * @dev Get donor organs by donor ID
     * @param _donorId ID of the donor
     * @return OrganType[] Array of organs
     */
    function getDonorOrgans(uint256 _donorId) external view returns (OrganType[] memory) {
        require(_donorId > 0 && _donorId <= donorCounter, "Invalid donor ID");
        return donors[_donorId].organs;
    }
}