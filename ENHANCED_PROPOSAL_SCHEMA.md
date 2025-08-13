# Enhanced Proposal Schema Documentation

## Overview
This document defines the comprehensive proposal structure that includes all required sections for professional RFP responses.

## Core Proposal Structure

### 1. Executive Summary
- **Purpose**: High-level overview of the proposal
- **Content**: 2-3 paragraphs highlighting key value propositions
- **Requirements**: Must address specific tender requirements and demonstrate understanding

### 2. Project Understanding
- **Purpose**: Demonstrate deep understanding of client requirements
- **Content**: Detailed analysis based on tender document analysis
- **Requirements**: Reference specific requirements from extracted text

### 3. Key Modules

#### 3.1 Discovery & Planning
- **Description**: Initial project analysis and planning phase
- **Deliverables**: Requirements analysis, project charter, technical specifications
- **Timeline**: Typically 2-4 weeks
- **Resources**: Business analysts, project managers, technical leads

#### 3.2 MVP Development
- **Description**: Minimum viable product development
- **Deliverables**: Core functionality, basic UI/UX, initial testing
- **Timeline**: 8-12 weeks depending on complexity
- **Resources**: Developers, designers, QA engineers

#### 3.3 Quote Comparison & AI Assistance
- **Description**: AI-powered comparison and recommendation engine
- **Deliverables**: AI models, comparison algorithms, recommendation system
- **Timeline**: 6-8 weeks
- **Resources**: AI/ML engineers, data scientists

#### 3.4 Policy Management & Engagement
- **Description**: Policy configuration and user engagement features
- **Deliverables**: Policy engine, user management, engagement tools
- **Timeline**: 4-6 weeks
- **Resources**: Backend developers, frontend developers

#### 3.5 Expansion & Automation
- **Description**: Scalability and automation features
- **Deliverables**: Auto-scaling, workflow automation, monitoring
- **Timeline**: 4-6 weeks
- **Resources**: DevOps engineers, automation specialists

### 4. Scope Analysis & Specifications

#### 4.1 Requirements
- Functional requirements extracted from tender
- Non-functional requirements (performance, security, etc.)
- Technical requirements and constraints

#### 4.2 Terms and Conditions
- Project terms and conditions
- Service level agreements
- Support and maintenance terms

#### 4.3 Pre-Requisites
- Client-side requirements
- Infrastructure prerequisites
- Access and permission requirements

#### 4.4 Assumptions
- Project assumptions
- Technical assumptions
- Business assumptions

#### 4.5 Exclusions
- Out-of-scope items
- Third-party integrations not included
- Future enhancements

### 5. Project Timeline (T1, T2, T3...)
- **T1**: Discovery & Planning Phase
- **T2**: MVP Development Phase
- **T3**: Advanced Features Phase
- **T4**: Testing & Deployment Phase
- **T5**: Go-Live & Support Phase

### 6. Project Milestones
- Key deliverable checkpoints
- Review and approval gates
- Payment milestones
- Success criteria for each milestone

### 7. Description Modules
- Detailed technical descriptions
- Implementation approaches
- Architecture diagrams
- Integration specifications

### 8. Technology Stack
- Frontend technologies
- Backend technologies
- Database technologies
- Cloud and infrastructure
- Development tools
- Security technologies

### 9. POD-Pricing (People On Demand)
- Resource allocation and pricing
- Role-based pricing structure
- Person-day calculations
- Cost breakdown by resource type

### 10. Gantt Chart
- Visual project timeline
- Task dependencies
- Critical path analysis
- Resource allocation timeline
- Milestone markers

## JSON Schema Structure

```typescript
interface EnhancedProposalData {
  // Core sections
  executiveSummary: string;
  projectUnderstanding: string;
  
  // Key modules
  keyModules: {
    discoveryAndPlanning: KeyModule;
    mvpDevelopment: KeyModule;
    quoteComparisonAndAI: KeyModule;
    policyManagementAndEngagement: KeyModule;
    expansionAndAutomation: KeyModule;
  };
  
  // Scope analysis
  scopeAnalysis: ScopeAnalysis;
  
  // Timeline and milestones
  projectTimeline: TimelineStructure;
  projectMilestones: Milestone[];
  
  // Technical details
  descriptionModules: TechnicalModule[];
  technologyStack: TechnologyItem[];
  
  // Pricing and planning
  podPricing: PODPricingStructure;
  ganttChart: GanttChartData;
}
```

## Implementation Notes

1. **Backward Compatibility**: The schema maintains existing fields for compatibility
2. **Extensibility**: Additional modules can be added to keyModules
3. **Validation**: Each section should be validated for completeness
4. **Export Support**: Structure supports export to Word/PDF formats
5. **Gantt Chart**: Can be rendered using chart libraries like Chart.js or D3.js

## Next Steps

1. Update Supabase Edge Function with enhanced prompt
2. Modify frontend components to display new sections
3. Implement export functionality for all sections
4. Add Gantt chart visualization
5. Test with sample tenders
