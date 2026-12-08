import mongoose from "mongoose";

const MessageSchema = new mongoose.Schema(
  {
    senderEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    receiverEmail: {
      type: String,
      required: true,
      lowercase: true,
      trim: true,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },

    isRead: {
      type: Boolean,
      default: false,
    },

    readAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

MessageSchema.index({
  receiverEmail: 1,
  isRead: 1,
});

const MessageModel = mongoose.model(
  "Message",
  MessageSchema,
  "MessagesTbl"
);

export default MessageModel;