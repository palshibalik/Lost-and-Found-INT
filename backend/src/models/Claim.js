import mongoose from "mongoose";

const claimSchema = new mongoose.Schema(
  {
    lostItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "LostItem",
      default: null,
    },
    lostItemId: {
      type: String,
      default: null,
    },
    foundItem: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "FoundItem",
      required: [true, "Found item reference is required."],
    },
    foundItemId: {
      type: String,
      default: null,
    },
    lostItemName: {
      type: String,
      trim: true,
      default: "",
    },
    foundItemName: {
      type: String,
      trim: true,
      default: "",
    },
    itemName: {
      type: String,
      trim: true,
      default: "",
    },
    claimant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    claimantName: {
      type: String,
      trim: true,
      default: "Campus User",
    },
    claimantEmail: {
      type: String,
      lowercase: true,
      trim: true,
      required: true,
    },
    claimantStudentId: {
      type: String,
      trim: true,
      default: "",
    },
    claimantPhone: {
      type: String,
      trim: true,
      default: "",
    },
    message: {
      type: String,
      trim: true,
      default: "I believe this found item belongs to me.",
    },
    proofDetails: {
      type: String,
      trim: true,
      default: "",
    },
    proofImage: {
      type: String,
      default: null,
    },
    matchScore: {
      type: Number,
      default: 0,
    },
    aiVerificationScore: {
      type: Number,
      default: null,
    },
    aiVerdict: {
      type: String,
      enum: ["Verified Match", "Needs Admin Review", "Likely Mismatch", null],
      default: null,
    },
    aiMatchingPoints: {
      type: [String],
      default: [],
    },
    aiConflictingPoints: {
      type: [String],
      default: [],
    },
    aiReasoning: {
      type: String,
      default: null,
    },
    aiVerifiedAt: {
      type: Date,
      default: null,
    },
    status: {
      type: String,
      enum: ["Pending Review", "Approved", "Rejected", "Recovered"],
      default: "Pending Review",
    },
    recoveryStatus: {
      type: String,
      default: "Claim Under Review",
    },
    handoverOtpHash: {
      type: String,
      select: false,
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewedBy: {
      type: String,
      default: null,
    },
    reviewNotes: {
      type: String,
      trim: true,
      default: "",
    },
    handedOverAt: {
      type: Date,
      default: null,
    },
    handedOverBy: {
      type: String,
      default: null,
    },
    handoverNotes: {
      type: String,
      trim: true,
      default: "",
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret) => {
        ret.id = String(ret._id);
        delete ret.__v;
        delete ret.handoverOtpHash;
        return ret;
      },
    },
    toObject: { virtuals: true },
  }
);

claimSchema.index({ foundItem: 1, claimantEmail: 1 });
claimSchema.index({ claimantEmail: 1, createdAt: -1 });
claimSchema.index({ status: 1, createdAt: -1 });

const Claim = mongoose.models.Claim || mongoose.model("Claim", claimSchema);
export default Claim;
