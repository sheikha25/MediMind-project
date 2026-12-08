
import mongoose from "mongoose";

const AchievementSchema = new mongoose.Schema(
  {
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
      ref: "User",
    },

    badgeId: {
      type: String,
      required: true,
      trim: true,
    },

    unlockedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent the same patient from earning
// the same badge more than once.
AchievementSchema.index(
  { patientId: 1, badgeId: 1 },
  { unique: true }
);

const AchievementModel =
  mongoose.models.Achievement ||
  mongoose.model("Achievement", AchievementSchema);

export default AchievementModel;
