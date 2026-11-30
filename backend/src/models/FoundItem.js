import mongoose from "mongoose";

const foundItemSchema = new mongoose.Schema(
  {
    itemName: {
      type: String,
      required: [true, "Item name is required."],
      trim: true,
    },
    category: {
      type: String,
      required: [true, "Category is required."],
      trim: true,
    },
    brand: {
      type: String,
      trim: true,
      default: "",
    },
    color: {
      type: String,
      trim: true,
      default: "",
    },
    foundDate: {
      type: String,
      required: [true, "Found date is required."],
      trim: true,
    },
    foundTime: {
      type: String,
      trim: true,
      default: "",
    },
    foundLocation: {
      type: String,
      required: [true, "Found location is required."],
      trim: true,
    },
    currentLocation: {
      type: String,
      trim: true,
      default: "",
    },
    description: {
      type: String,
      required: [true, "Description is required."],
      trim: true,
    },
    identifyingDetails: {
      type: String,
      trim: true,
      default: "",
    },
    finderName: {
      type: String,
      trim: true,
      default: "",
    },
    finderContact: {
      type: String,
      trim: true,
      default: "",
    },
    photoName: {
      type: String,
      default: null,
    },
    photoData: {
      type: String,
      default: null,
    },
    imageUrl: {
      type: String,
      default: null,
    },
    cloudinaryPublicId: {
      type: String,
      default: null,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    reportedBy: {
      type: String,
      trim: true,
      default: "Campus User",
    },
    reportedByEmail: {
      type: String,
      lowercase: true,
      trim: true,
      required: true,
    },
    status: {
      type: String,
      enum: [
        "Pending Verification",
        "Verified",
        "Rejected",
        "Claimed",
        "Recovered",
        "Returned",
      ],
      default: "Pending Verification",
    },
    verificationStatus: {
      type: String,
      enum: ["Pending", "Verified", "Rejected"],
      default: "Pending",
    },
    claimStatus: {
      type: String,
      default: "Not Claimed",
    },
    recoveryStatus: {
      type: String,
      default: "Awaiting Match",
    },
    matchStatus: {
      type: String,
      default: "Searching for matches",
    },
    matchScore: {
      type: Number,
      default: 0,
    },
    adminReviewed: {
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

foundItemSchema.index({ itemName: "text", category: "text", foundLocation: "text", description: "text" });
foundItemSchema.index({ reportedByEmail: 1, createdAt: -1 });
foundItemSchema.index({ status: 1, verificationStatus: 1, category: 1 });

const FoundItem =
  mongoose.models.FoundItem || mongoose.model("FoundItem", foundItemSchema);
export default FoundItem;
