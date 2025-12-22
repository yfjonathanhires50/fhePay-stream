pragma solidity ^0.8.24;

import { FHE, euint32, externalEuint32 } from "@fhevm/solidity/lib/FHE.sol";
import { ZamaEthereumConfig } from "@fhevm/solidity/config/ZamaConfig.sol";

contract FHEPayStream is ZamaEthereumConfig {
    
    struct PayrollData {
        string employeeId;                    
        euint32 encryptedSalary;        
        uint256 paymentDate;          
        uint256 paymentPeriod;          
        string department;            
        address employer;               
        uint256 timestamp;             
        uint32 decryptedSalary; 
        bool isVerified; 
    }
    

    mapping(string => PayrollData) public payrollData;
    
    string[] public employeeIds;
    
    event PayrollDataCreated(string indexed employeeId, address indexed employer);
    event DecryptionVerified(string indexed employeeId, uint32 decryptedSalary);
    
    constructor() ZamaEthereumConfig() {
    }
    
    function createPayrollData(
        string calldata employeeId,
        string calldata department,
        externalEuint32 encryptedSalary,
        bytes calldata inputProof,
        uint256 paymentDate,
        uint256 paymentPeriod
    ) external {
        require(bytes(payrollData[employeeId].employeeId).length == 0, "Payroll data already exists");
        
        require(FHE.isInitialized(FHE.fromExternal(encryptedSalary, inputProof)), "Invalid encrypted input");
        
        payrollData[employeeId] = PayrollData({
            employeeId: employeeId,
            encryptedSalary: FHE.fromExternal(encryptedSalary, inputProof),
            paymentDate: paymentDate,
            paymentPeriod: paymentPeriod,
            department: department,
            employer: msg.sender,
            timestamp: block.timestamp,
            decryptedSalary: 0,
            isVerified: false
        });
        
        FHE.allowThis(payrollData[employeeId].encryptedSalary);
        
        FHE.makePubliclyDecryptable(payrollData[employeeId].encryptedSalary);
        
        employeeIds.push(employeeId);
        
        emit PayrollDataCreated(employeeId, msg.sender);
    }
    
    function verifyDecryption(
        string calldata employeeId, 
        bytes memory abiEncodedClearValue,
        bytes memory decryptionProof
    ) external {
        require(bytes(payrollData[employeeId].employeeId).length > 0, "Payroll data does not exist");
        require(!payrollData[employeeId].isVerified, "Data already verified");
        
        bytes32[] memory cts = new bytes32[](1);
        cts[0] = FHE.toBytes32(payrollData[employeeId].encryptedSalary);
        
        FHE.checkSignatures(cts, abiEncodedClearValue, decryptionProof);
        
        uint32 decodedValue = abi.decode(abiEncodedClearValue, (uint32));
        
        payrollData[employeeId].decryptedSalary = decodedValue;
        payrollData[employeeId].isVerified = true;
        
        emit DecryptionVerified(employeeId, decodedValue);
    }
    
    function getEncryptedSalary(string calldata employeeId) external view returns (euint32) {
        require(bytes(payrollData[employeeId].employeeId).length > 0, "Payroll data does not exist");
        return payrollData[employeeId].encryptedSalary;
    }
    
    function getPayrollData(string calldata employeeId) external view returns (
        string memory department,
        uint256 paymentDate,
        uint256 paymentPeriod,
        address employer,
        uint256 timestamp,
        bool isVerified,
        uint32 decryptedSalary
    ) {
        require(bytes(payrollData[employeeId].employeeId).length > 0, "Payroll data does not exist");
        PayrollData storage data = payrollData[employeeId];
        
        return (
            data.department,
            data.paymentDate,
            data.paymentPeriod,
            data.employer,
            data.timestamp,
            data.isVerified,
            data.decryptedSalary
        );
    }
    
    function getAllEmployeeIds() external view returns (string[] memory) {
        return employeeIds;
    }
    
    function isAvailable() public pure returns (bool) {
        return true;
    }
}