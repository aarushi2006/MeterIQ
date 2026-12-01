# WEEKLY UPDATE of Yashit Arora (1024160006)

## 25/08/2026 — Use Case Diagram Development

**Work Done:**  
Started working on the use case diagram for MeterIQ. Identified the main users of the system and the key activities they would perform, such as viewing meter information, checking anomalies, and accessing forecasting results. Organised the use cases to explain the overall functionality of the platform.

**Learning/Outcome:**  
Understood how a use case diagram represents the interaction between users and the system and helps define the project scope.

---

## 30/08/2026 — Initial Dataset and System Understanding

**Work Done:**  
Reviewed the project requirements and explored the smart meter data used in MeterIQ. Developed a basic understanding of the type of consumption information available and how it could support anomaly detection and load forecasting. Discussed how the processed information could eventually be presented through the dashboard.

**Learning/Outcome:**  
Gained a clearer understanding of the project data and the relationship between smart meter information, analytics, and the user interface.

---

## 09/09/2026 — Dashboard Development

**Work Done:**  
Started developing the React-based dashboard for MeterIQ. Worked on the overall page layout, navigation, and presentation of meter-related information. Planned sections for dashboard summaries, anomaly analysis, and load forecasting so users could access the important information in an organised manner.

**Learning/Outcome:**  
Learned how to structure a dashboard using React and how UI design can make technical information easier to understand.

---

## 14/09/2026 — Project Documentation and Gantt Chart

**Work Done:**  
Worked on the project documentation and prepared the Gantt chart to organise the major project activities. Identified important milestones, divided the work into manageable stages, and documented the planned development sequence.

**Learning/Outcome:**  
Understood the importance of project scheduling, task distribution, and documentation in tracking progress throughout software development.

---

## 21/09/2026 — Initial Backend Understanding and Planning

**Work Done:**  
Started exploring the backend requirements of MeterIQ and how the frontend would communicate with the server. Reviewed the information the dashboard would need, including meter details, anomaly counts, risk levels, and forecasting information. Planned how these details could be obtained from backend APIs instead of relying only on static prototype values.

**Learning/Outcome:**  
Developed an initial understanding of frontend-backend communication, API responses, and the role of the backend in providing data to the dashboard.

---

## 28/09/2026 — Understanding the Data and ML Output Requirements

**Work Done:**  
Reviewed the smart meter data structure and discussed how analytical outputs could be used in the application. Focused on understanding the meaning of anomaly flags, risk levels, and forecasting results at a basic level. Considered which outputs would be useful to display to users and how they could be presented clearly in the dashboard.

**Learning/Outcome:**  
Understood the connection between the project's analytical component and its user interface, including the importance of presenting results in a meaningful and understandable format.

---

## 05/10/2026 — Frontend and Backend Integration Planning

**Work Done:**  
Reviewed the dashboard components and identified the information each section would require from the backend. Started planning the integration flow between React components and API endpoints. Considered how loading states, missing values, and unavailable data should be handled to avoid displaying misleading information.

**Learning/Outcome:**  
Learned the importance of consistent API responses and proper error handling when connecting a frontend application to a backend service.

---

## 19/10/2026 — Initial Backend Exploration

**Work Done:**  
Started examining the backend structure and the available API functionality for MeterIQ. Explored how meter information and pipeline status could be exposed to the frontend. Reviewed the expected response fields and considered how the dashboard could use these responses to display system status and meter-related information.

**Learning/Outcome:**  
Gained practical exposure to backend API structure and learned how API responses support communication between different parts of a software system.

---

## 20/10/2026 — UML Sequence Diagram Development

**Work Done:**  
Worked on preparing the UML sequence diagram for the anomaly and theft-risk detection workflow. Used the Level 2 Data Flow Diagram as a reference to identify the relevant participants and sequence of interactions. Represented the flow involving engineered features, unusual consumption detection, risk-score calculation, explainable evidence, storage of results, and dashboard decision support.

**Learning/Outcome:**  
Learned how a sequence diagram represents the order of interactions between system components and how it complements a data flow diagram by showing the sequence of messages.

---
## 26/10/2026 — Backend Development and API Integration

**Work Done:**  
Worked on connecting the React dashboard with the backend APIs. Reviewed the responses for meter information, consumption analytics, anomaly detection, and forecasting. Worked on displaying backend data in the dashboard instead of using static prototype values.

**Learning/Outcome:**  
Understood how REST APIs enable communication between frontend and backend components and how API responses can be used to update the user interface dynamically.

---

## 02/11/2026 — Authentication and Database Integration

**Work Done:**  
Worked on the authentication and user management requirements of MeterIQ. Reviewed the integration of MongoDB with the backend for storing user details, meter information, and investigation records. Worked on login functionality and access restrictions for different user roles.

**Learning/Outcome:**  
Learned how JWT authentication, database persistence, and role-based access control contribute to the security and functionality of a web application.

---

## 09/11/2026 — Dashboard Enhancement and ML Integration

**Work Done:**  
Worked on integrating the anomaly detection and load forecasting outputs with the React dashboard. Improved the presentation of consumption charts, meter statistics, risk classifications, and anomaly explanations. Reviewed loading states and error handling for unavailable data.

**Learning/Outcome:**  
Understood how machine learning outputs can be presented through an interactive user interface to make analytical results easier to interpret.

---

## 16/11/2026 — Investigation Workflow and Reporting

**Work Done:**  
Worked on the investigation management workflow, including creating cases, assigning analysts, updating investigation status, and reviewing submitted cases. Also worked on the reporting functionality for exporting meter, anomaly, regional, and investigation data in CSV format.

**Learning/Outcome:**  
Learned how different application modules communicate with each other and how database persistence supports real-world operational workflows.

---

## 24/11/2026 — System Integration and Cloud Deployment

**Work Done:**  
Worked on integrating the frontend, Express backend, and FastAPI ML service into a complete application. Participated in resolving integration issues and organising the repository structure. Worked on deploying the frontend through Vercel and connecting it with the backend and ML services deployed on Render.

**Learning/Outcome:**  
Gained practical experience in cloud deployment, environment configuration, service communication, and resolving issues that occur when moving an application from local development to production.

---

## 27/11/2026 — Application Refinement and Final Functionality

**Work Done:**  
Reviewed the deployed MeterIQ application and improved the overall user experience. Checked the meter management, user management, anomaly detection, forecasting, and investigation modules. Worked on ensuring that the different user roles had access to their respective functionality.

**Learning/Outcome:**  
Understood the importance of reviewing an application from the user's perspective and ensuring consistency across different modules.

---

## 01/12/2026 — Functional Testing and Final Documentation

**Work Done:**  
Performed functional testing of the deployed MeterIQ application. Tested authentication, role-based access control, meter searching and filtering, consumption analytics, anomaly explanations, load forecasting, investigation workflows, and CSV exports.

Prepared the final test case document containing eight major functional test cases. Recorded the expected and actual results after executing the tests. Updated the Gantt chart to reflect the completed project activities and reviewed the repository and final submission documents.

**Learning/Outcome:**  
Learned how structured test cases help evaluate software functionality and identify issues before final delivery. Gained experience in positive, negative, boundary, integration, and end-to-end testing.

---

## Overall Progress

Throughout the development of MeterIQ, my contributions focused on system design, React dashboard development, backend integration, authentication, investigation workflows, cloud deployment, functional testing, and project documentation.

Working on the project helped me understand the complete software development lifecycle, from requirements analysis and system modelling to implementation, integration, deployment, and testing.

The project was completed as an integrated smart-meter analytics platform with interactive dashboards, explainable anomaly detection, load forecasting, role-based user management, investigation workflows, and reporting functionality.

