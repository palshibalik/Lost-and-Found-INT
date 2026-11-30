import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    email: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    recipientEmail: {
      type: String,
      lowercase: true,
      trim: true,
      default: null,
    },
    targetRole: {
      type: String,
      enum: ["Student", "Admin", "All"],
      default: "Student",
    },
    type: {
      type: String,
      enum: ["report", "match", "claim", "success", "warning", "info", "system"],
      default: "info",
    },
    category: {
      type: String,
      default: "General",
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    itemId: {
      type: String,
      default: null,
    },
    itemName: {
      type: String,
      default: null,
    },
    relatedClaimId: {
      type: String,
      default: null,
    },
    link: {
      type: String,
      default: null,
    },
    read: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret.__v;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

notificationSchema.index({ email: 1, createdAt: -1 });
notificationSchema.index({ recipientEmail: 1, createdAt: -1 });
notificationSchema.index({ targetRole: 1, createdAt: -1 });

const Notification =
  mongoose.models.Notification ||
  mongoose.model("Notification", notificationSchema);
export default Notification;
