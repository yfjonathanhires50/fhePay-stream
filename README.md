# Confidential On-Chain Payroll Stream: fhePay-stream

The **fhePay-stream** project automates payroll distribution for DAO members while ensuring each monthly payment’s specific amount and total expenditure remain confidential. This innovative solution leverages **Zama's Fully Homomorphic Encryption (FHE) technology**, allowing users to compute payroll streams without revealing sensitive financial data.

## The Challenge of Payroll Confidentiality

In the evolving landscape of decentralized organizations (DAOs), maintaining privacy during financial transactions is crucial. Conventional payroll systems often expose sensitive information, making member salaries vulnerable to unwanted scrutiny or exploitation. This not only risks individual privacy but can also undermine trust within the organization. Moreover, compliant reporting necessitates sharing potentially sensitive expenditures, putting at stake the delicate balance between transparency and confidentiality.

## Enter FHE: The Privacy-First Solution

**Zama's Fully Homomorphic Encryption technology** provides the perfect blend of security and functionality. By using Zama's open-source libraries, such as **Concrete** and the **zama-fhe SDK**, our solution enables encrypted computations on salary amounts. This means that DAO administrators can manage payroll without ever needing to see or disclose the actual figures, thus maintaining privacy and security.

### How It Works:
1. Payroll calculations are executed on encrypted data, preventing exposure of sensitive amounts.
2. Individual account balances are computed in real-time without revealing any personal financial information.
3. Privacy-focused expenditure reports are generated, ensuring compliance while safeguarding member confidentiality.
4. Tax compliance proofs are encrypted, enabling reporting without the risk of data leaks.

## Key Features

- **Encrypted Stream Contracts**: Implement secure contracts that facilitate payroll distributions while keeping all financial figures confidential.
- **Real-Time Personal Balance Calculation**: Automatically calculate individual salaries and balances in real-time, without compromising user privacy.
- **Privacy Reports Generation**: Generate expenditure reports that adhere to regulatory requirements without exposing personal financial data.
- **Tax Compliance Encryption Proofs**: Provide encrypted proof of tax obligations without revealing sensitive amounts.

## Technology Stack

Our implementation is underpinned by a robust technology stack, ensuring reliability and security:

- **Zama SDK**: Core technology for confidential computing.
- **Solidity**: Smart contract programming language for Ethereum.
- **Node.js**: JavaScript runtime for backend services.
- **Hardhat/Foundry**: Development frameworks for Ethereum smart contracts.

## Directory Structure

Here's a quick glance at the directory layout of the **fhePay-stream** project. This structure keeps our files organized and easy to navigate.
fhePay-stream/
│
├── contracts/
│   └── fhePay-stream.sol
│
├── scripts/
│   ├── deploy.js
│   └── payRoll.js
│
├── test/
│   ├── testPayStream.js
│
├── package.json
├── hardhat.config.js
└── README.md

## Installation Guide

To set up the **fhePay-stream** project on your local machine, follow these steps:

1. **Clone this repository** onto your local machine. (Do not use `git clone` command or any URLs.)
2. Ensure you have [Node.js](https://nodejs.org/) (>=14.x) and npm installed. You can check this using:bash
   node -v
   npm -v

3. Navigate to the project directory and install the required dependencies:bash
   cd fhePay-stream
   npm install

   This command will fetch Zama's FHE libraries and other necessary packages.

## Build & Run Guide

Once you have set up the project, you can compile, test, and run it using the following commands:

1. **Compile Contracts**:bash
   npx hardhat compile

2. **Run Tests**:bash
   npx hardhat test

3. **Deploy Contracts**:bash
   npx hardhat run scripts/deploy.js --network <your_network>

Replace `<your_network>` with the desired Ethereum network configuration.

## Example Code Snippet

Below is an example demonstrating how to use the **fhePay-stream** contract for payroll distribution. This imaginary function illustrates initializing the contract and executing a payroll process:solidity
pragma solidity ^0.8.0;

import "./fhePay-stream.sol";

contract Payroll {
    fhePayStream private payStream;
    
    constructor(address _payStreamAddress) {
        payStream = fhePayStream(_payStreamAddress);
    }

    function executePayroll(address employee, uint256 encryptedSalary) public {
        require(msg.sender == owner, "Unauthorized access!");
        payStream.disburseSalary(employee, encryptedSalary);
    }
}

## Acknowledgements

This project is made possible by the pioneering efforts of the **Zama** team. Their innovative open-source tools and commitment to privacy in blockchain applications empower us to create confidential solutions like **fhePay-stream**. Thank you for leading the way in this transformative technology!