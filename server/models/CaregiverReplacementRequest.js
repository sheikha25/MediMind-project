
import mongoose from "mongoose";

const caregiverReplacementSchema = new mongoose.Schema(
  {
    patientEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    currentCaregiverEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    requestedBy: {
      type: String,
      enum: ["patient", "caregiver"],
      required: true,
    },


requestType: {
  type: String,
  enum: ["Replacement", "Disconnection"],
  default: "Replacement",
  required: true,
},


    reason: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    patientPreferences: {
      preferredGender: {
        type: String,
        enum: ["Female", "Male", "No Preference"],
        default: "No Preference",
      },

      preferredLanguage: {
        type: String,
        default: "",
        trim: true,
      },

      preferredRelationship: {
        type: String,
        enum: [
          "Family Member",
          "Professional Caregiver",
          "No Preference",
        ],
        default: "No Preference",
      },

      additionalRequirements: {
        type: String,
        default: "",
        maxlength: 1000,
      },
    },

    proposedCaregiverEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: "",
    },

    status: {
      type: String,
      enum: [
        "Pending",
        "Under Review",
        "Awaiting Replacement",
        "Awaiting Caregiver Response",
        "Awaiting Patient Confirmation",
        "Approved",
        "Rejected",
        "Completed",
      ],
      default: "Pending",
    },

    patientConsent: {
      type: String,
      enum: ["Pending", "Accepted", "Rejected"],
      default: "Pending",
    },

    patientRemarks: {
  type: String,
  default: "",
  trim: true,
  maxlength: 1000,
},

    proposedCaregiverConsent: {
      type: String,
      enum: ["Pending", "Accepted", "Rejected"],
      default: "Pending",
    },

    proposedCaregiverRemarks: {
  type: String,
  default: "",
  trim: true,
  maxlength: 1000,
},

    adminRemarks: {
      type: String,
      default: "",
      trim: true,
    },

    reviewedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

const CaregiverReplacementRequestModel =
  mongoose.models.CaregiverReplacementRequest ||
  mongoose.model(
    "CaregiverReplacementRequest",
    caregiverReplacementSchema
  );

export default CaregiverReplacementRequestModel;
