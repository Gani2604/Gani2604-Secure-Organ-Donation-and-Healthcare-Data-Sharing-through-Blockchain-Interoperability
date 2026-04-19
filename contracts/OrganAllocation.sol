// SPDX-License-Identifier: MIT
pragma solidity ^0.8.0;

import "./AccessControl.sol";
import "./DonorRegistry.sol";

/**
 * @title OrganAllocation Contract for MedLink
 * @dev Manages organ requests, matching, and allocation workflow
 * @notice This contract handles the complete organ allocation process
 */
contract OrganAllocation is MedLinkAccessControl {
    // Enums
    enum Urgency { LOW, MEDIUM, HIGH, CRITICAL }
    enum AllocationStatus { PENDING, MATCHED, APPROVED, COMPLETED, CANCELLED }

    // Structs
    struct OrganRequest {
        uint256 id;
        address patientAddress;
        DonorRegistry.OrganType organType;
        Urgency urgency;
        DonorRegistry.BloodType bloodType;
        uint256 matchedDonorId;
        AllocationStatus status;
        uint256 requestTimestamp;
        uint256 matchTimestamp;
        uint256 approvalTimestamp;
        address approvedBy;
        string medicalNotes;
    }

    struct CompatibilityScore {
        uint256 donorId;
        uint256 score;
        bool isCompatible;
    }

    // State variables
    uint256 private requestCounter;
    DonorRegistry public donorRegistry;
    
    mapping(uint256 => OrganRequest) public organRequests;
    mapping(address => uint256[]) public patientRequests;
    mapping(uint256 => uint256[]) public donorMatches; // donorId => requestIds[]
    mapping(DonorRegistry.OrganType => uint256[]) public requestsByOrgan;
    mapping(Urgency => uint256[]) public requestsByUrgency;

    // Blood type compatibility matrix
    mapping(DonorRegistry.BloodType => mapping(DonorRegistry.BloodType => bool)) public bloodCompatibility;

    // Events
    event RequestCreated(
        uint256 indexed requestId,
        address indexed patientAddress,
        DonorRegistry.OrganType organType,
        Urgency urgency,
        DonorRegistry.BloodType bloodType,
        string medicalNotes,
        uint256 timestamp
    );
    
    event OrganMatched(
        uint256 indexed requestId,
        uint256 indexed donorId,
        uint256 compatibilityScore
    );
    
    event AllocationApproved(
        uint256 indexed requestId,
        address indexed approvedBy,
        uint256 timestamp
    );
    
    event AllocationCompleted(
        uint256 indexed requestId,
        uint256 indexed donorId,
        uint256 timestamp
    );

    event AllocationCancelled(
        uint256 indexed requestId,
        address indexed cancelledBy,
        string reason
    );

    event RequestStatusUpdated(
        uint256 indexed requestId,
        AllocationStatus oldStatus,
        AllocationStatus newStatus
    );

    /**
     * @dev Constructor
     * @param _admin Address of the initial admin
     * @param _donorRegistryAddress Address of the DonorRegistry contract
     */
    constructor(
        address _admin,
        address _donorRegistryAddress
    ) MedLinkAccessControl(_admin) {
        require(_donorRegistryAddress != address(0), "Invalid donor registry address");
        donorRegistry = DonorRegistry(_donorRegistryAddress);
        requestCounter = 0;
        
        _initializeBloodCompatibility();
    }

    /**
     * @dev Initialize blood type compatibility matrix
     */
    function _initializeBloodCompatibility() private {
        // O- is universal donor
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.A_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.A_NEG] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.B_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.B_NEG] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.O_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.O_NEG] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.AB_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_NEG][DonorRegistry.BloodType.AB_NEG] = true;

        // O+ compatibility
        bloodCompatibility[DonorRegistry.BloodType.O_POS][DonorRegistry.BloodType.A_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_POS][DonorRegistry.BloodType.B_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_POS][DonorRegistry.BloodType.O_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.O_POS][DonorRegistry.BloodType.AB_POS] = true;

        // A- compatibility
        bloodCompatibility[DonorRegistry.BloodType.A_NEG][DonorRegistry.BloodType.A_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.A_NEG][DonorRegistry.BloodType.A_NEG] = true;
        bloodCompatibility[DonorRegistry.BloodType.A_NEG][DonorRegistry.BloodType.AB_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.A_NEG][DonorRegistry.BloodType.AB_NEG] = true;

        // A+ compatibility
        bloodCompatibility[DonorRegistry.BloodType.A_POS][DonorRegistry.BloodType.A_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.A_POS][DonorRegistry.BloodType.AB_POS] = true;

        // B- compatibility
        bloodCompatibility[DonorRegistry.BloodType.B_NEG][DonorRegistry.BloodType.B_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.B_NEG][DonorRegistry.BloodType.B_NEG] = true;
        bloodCompatibility[DonorRegistry.BloodType.B_NEG][DonorRegistry.BloodType.AB_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.B_NEG][DonorRegistry.BloodType.AB_NEG] = true;

        // B+ compatibility
        bloodCompatibility[DonorRegistry.BloodType.B_POS][DonorRegistry.BloodType.B_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.B_POS][DonorRegistry.BloodType.AB_POS] = true;

        // AB- compatibility
        bloodCompatibility[DonorRegistry.BloodType.AB_NEG][DonorRegistry.BloodType.AB_POS] = true;
        bloodCompatibility[DonorRegistry.BloodType.AB_NEG][DonorRegistry.BloodType.AB_NEG] = true;

        // AB+ compatibility (AB+ can only donate to AB+)
        bloodCompatibility[DonorRegistry.BloodType.AB_POS][DonorRegistry.BloodType.AB_POS] = true;
    }

    /**
     * @dev Create a new organ request
     * @param _organType Type of organ needed
     * @param _urgency Urgency level of the request
     * @param _bloodType Patient's blood type
     * @param _medicalNotes Additional medical notes
     */
    function createOrganRequest(
        DonorRegistry.OrganType _organType,
        Urgency _urgency,
        DonorRegistry.BloodType _bloodType,
        string memory _medicalNotes
    ) external onlyPatient whenNotPaused nonReentrant {
        require(bytes(_medicalNotes).length > 0, "Medical notes required");

        requestCounter++;
        uint256 requestId = requestCounter;

        OrganRequest storage newRequest = organRequests[requestId];
        newRequest.id = requestId;
        newRequest.patientAddress = msg.sender;
        newRequest.organType = _organType;
        newRequest.urgency = _urgency;
        newRequest.bloodType = _bloodType;
        newRequest.status = AllocationStatus.PENDING;
        newRequest.requestTimestamp = block.timestamp;
        newRequest.medicalNotes = _medicalNotes;

        // Update mappings
        patientRequests[msg.sender].push(requestId);
        requestsByOrgan[_organType].push(requestId);
        requestsByUrgency[_urgency].push(requestId);

        emit RequestCreated(
            requestId,
            msg.sender,
            _organType,
            _urgency,
            _bloodType,
            _medicalNotes,
            block.timestamp
        );
    }

    /**
     * @dev Find compatible donors for a specific request
     * @param _requestId ID of the organ request
     * @return CompatibilityScore[] Array of compatible donors with scores
     */
    function findCompatibleDonors(uint256 _requestId) external view returns (CompatibilityScore[] memory) {
        require(_requestId > 0 && _requestId <= requestCounter, "Invalid request ID");
        
        OrganRequest storage request = organRequests[_requestId];
        uint256[] memory organDonors = donorRegistry.getActiveDonorsByOrgan(request.organType);
        
        CompatibilityScore[] memory compatibleDonors = new CompatibilityScore[](organDonors.length);
        uint256 compatibleCount = 0;

        for (uint256 i = 0; i < organDonors.length; i++) {
            uint256 donorId = organDonors[i];
            (,, , , DonorRegistry.BloodType donorBloodType, , , , ,) = donorRegistry.getDonor(donorId);
            
            if (bloodCompatibility[donorBloodType][request.bloodType]) {
                compatibleDonors[compatibleCount] = CompatibilityScore({
                    donorId: donorId,
                    score: _calculateCompatibilityScore(donorId, _requestId),
                    isCompatible: true
                });
                compatibleCount++;
            }
        }

        // Resize array to actual compatible count
        CompatibilityScore[] memory result = new CompatibilityScore[](compatibleCount);
        for (uint256 i = 0; i < compatibleCount; i++) {
            result[i] = compatibleDonors[i];
        }

        return result;
    }

    /**
     * @dev Calculate compatibility score between donor and request
     * @param _donorId ID of the donor
     * @param _requestId ID of the request
     * @return uint256 Compatibility score
     */
    function _calculateCompatibilityScore(uint256 _donorId, uint256 _requestId) private view returns (uint256) {
        OrganRequest storage request = organRequests[_requestId];
        (,, , uint256 donorAge, DonorRegistry.BloodType donorBloodType, , , , ,) = donorRegistry.getDonor(_donorId);
        
        uint256 score = 100; // Base score

        // Blood type exact match bonus
        if (donorBloodType == request.bloodType) {
            score += 20;
        }

        // Age factor (younger donors get higher scores)
        if (donorAge <= 30) {
            score += 15;
        } else if (donorAge <= 45) {
            score += 10;
        } else if (donorAge <= 60) {
            score += 5;
        }

        // Urgency factor
        if (request.urgency == Urgency.CRITICAL) {
            score += 25;
        } else if (request.urgency == Urgency.HIGH) {
            score += 15;
        } else if (request.urgency == Urgency.MEDIUM) {
            score += 10;
        }

        return score;
    }

    /**
     * @dev Match a donor to a request (admin only)
     * @param _requestId ID of the organ request
     * @param _donorId ID of the donor
     */
    function matchDonorToRequest(uint256 _requestId, uint256 _donorId) external onlyAdmin whenNotPaused {
        require(_requestId > 0 && _requestId <= requestCounter, "Invalid request ID");
        require(_donorId > 0, "Invalid donor ID");
        
        OrganRequest storage request = organRequests[_requestId];
        require(request.status == AllocationStatus.PENDING, "Request not in pending status");

        // Verify compatibility
        (,, , , DonorRegistry.BloodType donorBloodType, DonorRegistry.OrganType[] memory donorOrgans, , , ,) = donorRegistry.getDonor(_donorId);
        
        bool hasOrgan = false;
        for (uint256 i = 0; i < donorOrgans.length; i++) {
            if (donorOrgans[i] == request.organType) {
                hasOrgan = true;
                break;
            }
        }
        
        require(hasOrgan, "Donor does not have the required organ");
        require(bloodCompatibility[donorBloodType][request.bloodType], "Blood type incompatible");

        // Update request
        AllocationStatus oldStatus = request.status;
        request.matchedDonorId = _donorId;
        request.status = AllocationStatus.MATCHED;
        request.matchTimestamp = block.timestamp;

        // Update mappings
        donorMatches[_donorId].push(_requestId);

        uint256 compatibilityScore = _calculateCompatibilityScore(_donorId, _requestId);

        emit OrganMatched(_requestId, _donorId, compatibilityScore);
        emit RequestStatusUpdated(_requestId, oldStatus, AllocationStatus.MATCHED);
    }

    /**
     * @dev Approve an allocation (admin only)
     * @param _requestId ID of the organ request
     */
    function approveAllocation(uint256 _requestId) external onlyAdmin whenNotPaused {
        require(_requestId > 0 && _requestId <= requestCounter, "Invalid request ID");
        
        OrganRequest storage request = organRequests[_requestId];
        require(request.status == AllocationStatus.MATCHED, "Request must be matched first");

        AllocationStatus oldStatus = request.status;
        request.status = AllocationStatus.APPROVED;
        request.approvalTimestamp = block.timestamp;
        request.approvedBy = msg.sender;

        emit AllocationApproved(_requestId, msg.sender, block.timestamp);
        emit RequestStatusUpdated(_requestId, oldStatus, AllocationStatus.APPROVED);
    }

    /**
     * @dev Complete an allocation (admin only)
     * @param _requestId ID of the organ request
     */
    function completeAllocation(uint256 _requestId) external onlyAdmin whenNotPaused {
        require(_requestId > 0 && _requestId <= requestCounter, "Invalid request ID");
        
        OrganRequest storage request = organRequests[_requestId];
        require(request.status == AllocationStatus.APPROVED, "Request must be approved first");

        AllocationStatus oldStatus = request.status;
        request.status = AllocationStatus.COMPLETED;

        emit AllocationCompleted(_requestId, request.matchedDonorId, block.timestamp);
        emit RequestStatusUpdated(_requestId, oldStatus, AllocationStatus.COMPLETED);
    }

    /**
     * @dev Cancel an allocation request
     * @param _requestId ID of the organ request
     * @param _reason Reason for cancellation
     */
    function cancelAllocation(uint256 _requestId, string memory _reason) external whenNotPaused {
        require(_requestId > 0 && _requestId <= requestCounter, "Invalid request ID");
        require(bytes(_reason).length > 0, "Reason required");
        
        OrganRequest storage request = organRequests[_requestId];
        require(
            msg.sender == request.patientAddress || hasRole(ADMIN_ROLE, msg.sender),
            "Only patient or admin can cancel"
        );
        require(
            request.status != AllocationStatus.COMPLETED && request.status != AllocationStatus.CANCELLED,
            "Cannot cancel completed or already cancelled request"
        );

        AllocationStatus oldStatus = request.status;
        request.status = AllocationStatus.CANCELLED;

        emit AllocationCancelled(_requestId, msg.sender, _reason);
        emit RequestStatusUpdated(_requestId, oldStatus, AllocationStatus.CANCELLED);
    }

    /**
     * @dev Get organ request details
     * @param _requestId ID of the request
     * @return id Request ID
     * @return patientAddress Patient address
     * @return organType Organ type needed
     * @return urgency Request urgency level
     * @return bloodType Patient blood type
     * @return matchedDonorId Matched donor ID
     * @return status Allocation status
     * @return requestTimestamp Request creation timestamp
     * @return matchTimestamp Match timestamp
     * @return medicalNotes Medical notes
     */
    function getOrganRequest(uint256 _requestId) external view returns (
        uint256 id,
        address patientAddress,
        DonorRegistry.OrganType organType,
        Urgency urgency,
        DonorRegistry.BloodType bloodType,
        uint256 matchedDonorId,
        AllocationStatus status,
        uint256 requestTimestamp,
        uint256 matchTimestamp,
        string memory medicalNotes
    ) {
        require(_requestId > 0 && _requestId <= requestCounter, "Invalid request ID");
        
        OrganRequest storage request = organRequests[_requestId];
        return (
            request.id,
            request.patientAddress,
            request.organType,
            request.urgency,
            request.bloodType,
            request.matchedDonorId,
            request.status,
            request.requestTimestamp,
            request.matchTimestamp,
            request.medicalNotes
        );
    }

    /**
     * @dev Get requests by patient address
     * @param _patientAddress Address of the patient
     * @return uint256[] Array of request IDs
     */
    function getPatientRequests(address _patientAddress) external view returns (uint256[] memory) {
        return patientRequests[_patientAddress];
    }

    /**
     * @dev Get requests by organ type
     * @param _organType Organ type to filter by
     * @return uint256[] Array of request IDs
     */
    function getRequestsByOrgan(DonorRegistry.OrganType _organType) external view returns (uint256[] memory) {
        return requestsByOrgan[_organType];
    }

    /**
     * @dev Get requests by urgency level
     * @param _urgency Urgency level to filter by
     * @return uint256[] Array of request IDs
     */
    function getRequestsByUrgency(Urgency _urgency) external view returns (uint256[] memory) {
        return requestsByUrgency[_urgency];
    }

    /**
     * @dev Get total number of requests
     * @return uint256 Total request count
     */
    function getTotalRequests() external view returns (uint256) {
        return requestCounter;
    }

    /**
     * @dev Get matches for a specific donor
     * @param _donorId ID of the donor
     * @return uint256[] Array of request IDs matched to this donor
     */
    function getDonorMatches(uint256 _donorId) external view returns (uint256[] memory) {
        return donorMatches[_donorId];
    }

    /**
     * @dev Check blood type compatibility
     * @param _donorBloodType Donor's blood type
     * @param _recipientBloodType Recipient's blood type
     * @return bool True if compatible
     */
    function isBloodTypeCompatible(
        DonorRegistry.BloodType _donorBloodType,
        DonorRegistry.BloodType _recipientBloodType
    ) external view returns (bool) {
        return bloodCompatibility[_donorBloodType][_recipientBloodType];
    }
}