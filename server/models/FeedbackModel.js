
import mongoose from "mongoose";

const feedbackSchema = new mongoose.Schema(
  {
    userName: {
      type: String,
      required: true,
      trim: true,
    },

    userEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    userRole: {
      type: String,
      enum: ["patient", "caregiver"],
      required: true,
    },

    category: {
      type: String,
      enum: [
        "General Feedback",
        "Suggestion",
        "Reminder Effectiveness",
        "Report Issue",
      ],
      required: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },

    rating: {
      type: Number,
      min: 1,
      max: 5,
      default: null,
    },

    status: {
      type: String,
      enum: ["New", "Under Review", "Resolved"],
      default: "New",
    },

    adminRemarks: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

const FeedbackModel =
  mongoose.models.Feedback ||
  mongoose.model("Feedback", feedbackSchema);

export default FeedbackModel;
