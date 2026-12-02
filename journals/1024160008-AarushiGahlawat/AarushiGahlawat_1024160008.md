# WEEKLY UPDATE OF AARUSHI GAHLAWAT(1024160008)

## 25/08/2026 — Data Flow Diagram Development

### Work Completed
- Created the Level 0 DFD representing the overall MeterIQ system and its interaction with external entities.
- Created the Level 1 DFD, decomposing the system into major processes such as data preprocessing, anomaly detection, load forecasting, and decision support.
- Created the Level 2 DFD to provide further detail about data movement within the major processes.
- Maintained consistency between the different DFD levels.

### Learning
Understood how DFDs represent the movement and transformation of data and how different levels provide increasing detail about a system.

### Challenges Faced
- Maintaining consistency between the three DFD levels.
- Deciding the appropriate level of detail.
- Representing the complete workflow without making the diagrams unnecessarily complex.

---

## 29/08/2026 — Dataset Exploration and Data Quality Analysis

### Work Completed
- Explored the available smart-meter datasets and examined attributes such as meter ID, timestamp, and electricity consumption.
- Investigated missing values, duplicate records, and inconsistent data.
- Studied the time-series characteristics of electricity consumption.
- Started preparing raw data for further analysis and ML processing.
- Identified important data fields required for subsequent analysis.

### Learning
Understood the importance of exploring and validating real-world datasets before applying machine learning techniques.

### Challenges Faced
- Understanding time-series data and its consumption patterns.
- Identifying relevant features without removing useful information.
- Handling data-quality issues while preserving meaningful observations.

---

## 09/09/2026 — EDA and Data Preprocessing

### Work Completed
- Performed Exploratory Data Analysis (EDA) on the smart-meter datasets.
- Analysed electricity consumption patterns and the structure of the available data.
- Investigated missing values, duplicate records, and other data-quality issues.
- Worked on data preprocessing to prepare the dataset for further ML processing.
- Studied temporal and consumption-related patterns.
- Analysed the requirements of anomaly/risk detection and short-term load forecasting.
- Studied suitable ML approaches for the two analytical tasks.

### Learning
Developed a better understanding of smart-meter time-series data, preprocessing techniques, and the requirements of anomaly detection and forecasting.

### Challenges Faced
- Understanding the structure and characteristics of the data.
- Handling data-quality issues while preserving useful patterns.
- Identifying features relevant to anomaly detection and forecasting.
- Understanding the suitability of different ML approaches.

### Current Status
EDA and initial data preprocessing were completed, and suitable approaches for the two ML tasks were studied.

---

## 14/09/2026 — ER Diagram and Activity Diagram

### Work Completed
- Completed the Entity Relationship (ER) Diagram for MeterIQ.
- Identified the major entities required for the system and represented their relationships.
- Designed the Activity Diagram to represent the step-by-step system workflow.
- Ensured consistency with the earlier DFDs and identified data requirements.
- Organised the diagrams for inclusion in the project documentation.

### Learning
Understood how an ER Diagram represents data entities and relationships, while an Activity Diagram represents the sequence of activities within a system.

### Challenges Faced
- Identifying appropriate entities and relationships.
- Representing the workflow clearly.
- Maintaining consistency between the ER Diagram, Activity Diagram, and DFDs.
- Choosing an appropriate level of detail.

---

## 14/09/2026 — Feature Engineering and Prepared Dataset

### Work Completed
- Worked on feature engineering for the prepared smart-meter data.
- Created temporal and consumption-related features for subsequent ML development.
- Prepared and reviewed the dataset for machine learning.
- Examined the suitability of the engineered features for anomaly/risk detection and short-term load forecasting.
- Updated the project documentation according to the development progress.

### Learning
Developed a better understanding of feature engineering for time-series data and its role in preparing useful inputs for machine learning models.

### Challenges Faced
- Selecting meaningful features while preserving consumption patterns.
- Handling time-dependent features appropriately.
- Ensuring the prepared dataset was suitable for the intended ML tasks.

### Current Status
The initial system diagrams, EDA, preprocessing, and feature engineering work were completed. The prepared dataset was ready for model development.

---

## 21/09/2026 — Initial ML Model Planning

### Work Completed
- Reviewed the requirements of the anomaly/risk detection and short-term load forecasting use cases.
- Studied possible machine learning approaches based on the characteristics of the prepared smart-meter dataset.
- Considered how consumption patterns and temporal features could be used by the analytical models.
- Reviewed the expected inputs and outputs of the ML components.
- Planned the next steps for model development and performance evaluation.

### Learning
Understood the importance of selecting ML approaches according to the problem requirements, data characteristics, and intended outputs.

### Challenges Faced
- Determining suitable approaches for two different analytical tasks.
- Understanding how time-series characteristics affect model selection.
- Identifying appropriate evaluation methods for the intended models.

---

## 05/10/2026 — Anomaly and Theft-Risk Detection Development

### Work Completed
- Started working on the ML component for identifying unusual smart-meter consumption behaviour.
- Explored how consumption patterns and engineered features could help identify potentially anomalous readings.
- Worked on the initial anomaly/risk detection workflow.
- Considered how anomaly results could be converted into useful risk-related information for further analysis.
- Reviewed how detection outputs could be represented for the MeterIQ dashboard.

### Learning
Developed a better understanding of anomaly detection in smart-meter data and how unusual consumption behaviour can be identified for further investigation.

### Challenges Faced
- Distinguishing unusual consumption from normal variations.
- Understanding the influence of consumption patterns on detection results.
- Considering how anomaly results should be interpreted before assigning risk.

---

## 12/10/2026 — Short-Term Load Forecasting Development

### Work Completed
- Worked on the short-term load forecasting component of MeterIQ.
- Reviewed the prepared time-series data and relevant temporal features.
- Explored how historical consumption information could support future load predictions.
- Considered the need to compare model predictions against actual consumption values.
- Reviewed how forecasting results could be presented to users through the dashboard.

### Learning
Understood the basic workflow of short-term load forecasting, including the use of historical observations, temporal features, and prediction evaluation.

### Challenges Faced
- Understanding consumption variations over time.
- Selecting appropriate historical information for forecasting.
- Evaluating predictions and interpreting forecasting errors.

---
## 14/10/2026 — Class Diagram Development

### Work Completed
- Worked on the UML Class Diagram for the MeterIQ system.
- Identified the main classes required to represent the system's structure.
- Defined relevant class attributes, operations, and relationships according to the planned system functionality.
- Reviewed the diagram for consistency with the ER Diagram, DFDs, and other system design documents.
- Organised the Class Diagram for inclusion in the project report.

### Learning
Understood how a UML Class Diagram represents the static structure of a system, including classes, attributes, methods, and relationships.

### Challenges Faced
- Identifying appropriate classes and their responsibilities.
- Distinguishing database entities from application-level classes.
- Representing relationships clearly while maintaining consistency with the existing diagrams.

---

## 19/10/2026 — ML Pipeline Development and Validation

### Work Completed
- Continued work on the ML workflow for smart-meter analytics.
- Reviewed the flow from prepared data and engineered features to analytical outputs.
- Examined the structure of the outputs required for anomaly detection and load forecasting.
- Worked on checking the consistency and usability of the data passed through the analytical workflow.
- Identified areas requiring further testing and validation.

### Learning
Understood the importance of validating the ML workflow and checking that data and outputs remain consistent throughout the pipeline.

### Challenges Faced
- Ensuring that data was suitable for the relevant analytical tasks.
- Checking the consistency of model inputs and outputs.
- Identifying issues that could affect the reliability of the results.

---
## 26/10/2026 — Anomaly Detection Pipeline Development

### Work Completed
- Continued development of the anomaly detection pipeline using the prepared smart-meter dataset.
- Worked with statistical baseline methods and Isolation Forest for identifying unusual consumption behaviour.
- Reviewed anomaly scores and their classification into normal, review, and high-risk categories.
- Examined how suspicious observations could be represented through explainable indicators.

### Learning
Developed a better understanding of unsupervised anomaly detection and how statistical and machine learning approaches can complement each other.

### Challenges Faced
- Distinguishing unusual consumption patterns from normal variations.
- Selecting appropriate risk thresholds.
- Interpreting anomalies without treating them as confirmed electricity theft.

---

## 02/11/2026 — ML Model Evaluation and Explainability

### Work Completed
- Reviewed the outputs of the anomaly detection and load forecasting models.
- Examined the distribution of anomaly scores across different smart meters.
- Worked on generating meaningful explanations for flagged consumption observations.
- Reviewed forecasting evaluation methods, including MAE and MAPE.
- Examined the comparison between model predictions and baseline predictions.

### Learning
Understood the importance of evaluating machine learning models using suitable metrics and presenting their outputs in an interpretable manner.

### Challenges Faced
- Interpreting model performance across different meters.
- Handling variations in electricity consumption patterns.
- Ensuring that anomaly explanations accurately represented the underlying indicators.

---

## 09/11/2026 — ML Pipeline Validation and Testing

### Work Completed
- Worked on validating the preprocessing and feature engineering pipeline.
- Reviewed checks for duplicate observations, missing values, timestamp ordering, and invalid data.
- Examined lag and rolling-window features used in the analytical workflow.
- Reviewed automated test cases for preprocessing, feature engineering, and anomaly detection.
- Worked on maintaining consistency between the analytical outputs and the application requirements.

### Learning
Understood the importance of automated testing and data validation in improving the reliability of machine learning pipelines.

### Challenges Faced
- Handling large volumes of smart-meter observations.
- Maintaining the correct chronological order of time-series data.
- Ensuring that invalid input data was identified during preprocessing.

---

## 16/11/2026 — Forecasting Development and Analytical Output Preparation

### Work Completed
- Continued work on the short-term load forecasting component.
- Reviewed the use of HistGradientBoostingRegressor for predicting electricity consumption.
- Examined the chronological separation of training and testing observations.
- Worked on preparing analytical results for consumption charts, anomaly summaries, and forecasting visualisations.
- Reviewed the use of Parquet files for storing processed analytical outputs.

### Learning
Gained a better understanding of time-series forecasting, model evaluation, and efficient storage of large analytical datasets.

### Challenges Faced
- Processing large datasets efficiently.
- Handling missing historical observations.
- Preparing model outputs in a format suitable for application integration.

---

## 24/11/2026 — FastAPI Service and Backend Integration

### Work Completed
- Participated in integrating the machine learning pipeline with the FastAPI service.
- Reviewed endpoints for consumption analytics, anomaly detection, meter information, and forecasting.
- Worked on ensuring that processed analytical outputs could be accessed by the Express backend.
- Participated in reviewing the deployment configuration of the ML service on Render.
- Checked the availability of analytical results in the integrated MeterIQ application.

### Learning
Understood how machine learning models can be integrated into a software application using APIs and deployed as an independent service.

### Challenges Faced
- Managing large analytical artifacts during deployment.
- Maintaining consistency between ML service responses and backend requirements.
- Handling unavailable data and service errors.

---

## 27/11/2026 — Forward Forecasting and Final ML Review

### Work Completed
- Reviewed the seven-day forward forecasting functionality of MeterIQ.
- Examined the use of hourly consumption data, historical lag features, and rolling averages.
- Reviewed the distinction between historical prediction results and forward forecasts.
- Checked the presentation of anomaly indicators, risk classifications, and forecasting results in the application.
- Reviewed the limitations associated with historical smart-meter data and the absence of confirmed theft labels.

### Learning
Developed a clearer understanding of the difference between historical model evaluation and future consumption forecasting. Learned the importance of communicating model and dataset limitations.

### Challenges Faced
- Handling uncertainty in future consumption predictions.
- Ensuring that forecasting results were interpreted within the available data coverage.
- Presenting anomaly flags as indicators requiring further investigation.

---

## 01/12/2026 — Final System Testing and Documentation

### Work Completed
- Participated in the final functional testing of the MeterIQ application.
- Reviewed consumption analytics, anomaly detection, risk explanations, and load forecasting functionality.
- Checked the availability of analytical outputs and report exports.
- Participated in preparing the final test case document and updating the Gantt chart.
- Reviewed the machine learning methodology, system diagrams, and project report for final submission.

### Learning
Understood how machine learning development, system integration, software testing, and technical documentation contribute to the completion of a software engineering project.

### Challenges Faced
- Ensuring consistency between analytical results and application functionality.
- Presenting complex technical information in an understandable manner.
- Completing the final documentation and system verification.

---

## Overall Progress

Throughout the MeterIQ project, my contributions focused on data flow diagrams, system modelling, exploratory data analysis, data preprocessing, feature engineering, anomaly detection, load forecasting, ML pipeline validation, API integration, and project documentation.

The project provided practical experience in working with real-world smart-meter data and integrating machine learning techniques into a complete software application.

The final MeterIQ platform brings together smart-meter analytics, explainable anomaly detection, load forecasting, and investigation support to assist electricity distribution utilities in analysing consumption patterns and making informed operational decisions.
