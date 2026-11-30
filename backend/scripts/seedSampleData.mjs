import mongoose from "mongoose";
import User from "../src/models/User.js";
import FoundItem from "../src/models/FoundItem.js";
import LostItem from "../src/models/LostItem.js";
import Claim from "../src/models/Claim.js";
import { verifyClaimWithAI } from "../src/lib/groqAI.js";

const MONGODB_URI =
  process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/campus-lost-found";

async function main() {
  await mongoose.connect(MONGODB_URI);
  console.log("Connected to MongoDB:", MONGODB_URI);

  // Drop stale unique phone_1 index if it still exists from before email migration
  try {
    const indexes = await User.collection.indexes();
    if (indexes.some((idx) => idx.name === "phone_1")) {
      await User.collection.dropIndex("phone_1");
      console.log("Dropped stale phone_1 unique index on users collection.");
    }
  } catch (idxErr) {
    // Ignore if collection or index doesn't exist yet
  }

  // 1. Ensure sample Student and Admin users exist
  let admin = await User.findOne({ email: "admin@campusfind.edu" });
  if (!admin) {
    admin = await User.create({
      name: "CampusFind Admin",
      email: "admin@campusfind.edu",
      studentId: "ADMIN-001",
      adminId: "ADMIN-001",
      password: "Admin@12345",
      role: "Admin",
      verified: true,
      verifiedAt: new Date(),
      department: "Administration",
    });
  }

  let student = await User.findOne({ email: "aarav.sharma@campus.edu" });
  if (!student) {
    student = await User.create({
      name: "Aarav Sharma",
      email: "aarav.sharma@campus.edu",
      studentId: "STU-2026-101",
      password: "Password123!",
      role: "Student",
      verified: true,
      verifiedAt: new Date(),
      department: "Computer Science",
      year: "3rd Year",
    });
  }

  let finder = await User.findOne({ email: "priya.nair@campus.edu" });
  if (!finder) {
    finder = await User.create({
      name: "Priya Nair",
      email: "priya.nair@campus.edu",
      studentId: "STU-2026-205",
      password: "Password123!",
      role: "Student",
      verified: true,
      verifiedAt: new Date(),
      department: "Electronics",
      year: "2nd Year",
    });
  }

  const samples = [
    {
      label: "Sample 1 (Strong Match)",
      found: {
        itemName: "Black Sony WH-1000XM4 Headphones",
        category: "Electronics",
        brand: "Sony",
        color: "Black",
        foundDate: "2026-11-29",
        foundTime: "14:30",
        foundLocation: "Central Library - 2nd Floor Study Desk 14",
        currentLocation: "Student Affairs Lost & Found Desk",
        description:
          "Wireless over-ear headphones found inside a dark grey hard-shell zip case with a USB-C cable.",
        identifyingDetails:
          "Small round NASA sticker on the right earcup and initials 'A.S.' written inside the case pocket.",
        finderName: finder.name,
        finderContact: finder.email,
        user: finder._id,
        reportedBy: finder.name,
        reportedByEmail: finder.email,
        status: "Verified",
        verificationStatus: "Verified",
      },
      lost: {
        itemName: "Sony WH-1000XM4 Wireless Headphones",
        category: "Electronics",
        brand: "Sony",
        color: "Black",
        lostDate: "2026-11-29",
        lostTime: "13:45",
        location: "Central Library 2nd Floor",
        description:
          "Left my black Sony XM4 headphones in a dark grey zip case at a study table in the library.",
        identifyingDetails:
          "Has a small NASA sticker on the right earcup and my initials A.S. inside the case.",
        user: student._id,
        reportedBy: student.name,
        reportedByEmail: student.email,
        status: "Match Found",
      },
      claimMessage:
        "These are my Sony WH-1000XM4 headphones that I left at Central Library 2nd floor yesterday afternoon.",
      proofDetails:
        "They are inside a dark grey hard zip case with a USB-C cable, there is a small NASA sticker on the right earcup, and 'A.S.' is written inside the inner pocket.",
    },
    {
      label: "Sample 2 (Ambiguous / Needs Review)",
      found: {
        itemName: "Blue Hydro Flask Water Bottle (32 oz)",
        category: "Accessories",
        brand: "Hydro Flask",
        color: "Cobalt Blue",
        foundDate: "2026-11-28",
        foundTime: "11:15",
        foundLocation: "Science Block B - Outside Room 204",
        currentLocation: "Security Office",
        description:
          "Insulated stainless steel water bottle with a black straw lid.",
        identifyingDetails:
          "Small dent near the bottom rim and a faded mountain decal.",
        finderName: finder.name,
        finderContact: finder.email,
        user: finder._id,
        reportedBy: finder.name,
        reportedByEmail: finder.email,
        status: "Verified",
        verificationStatus: "Verified",
      },
      lost: {
        itemName: "Blue Water Bottle",
        category: "Accessories",
        brand: "Unknown",
        color: "Blue",
        lostDate: "2026-11-28",
        lostTime: "10:30",
        location: "Science Block",
        description: "Lost my blue metal water bottle somewhere near Science Block.",
        identifyingDetails: "It has a black cap.",
        user: student._id,
        reportedBy: student.name,
        reportedByEmail: student.email,
        status: "Match Found",
      },
      claimMessage:
        "I lost my blue water bottle near the Science Block on Nov 28.",
      proofDetails:
        "It's a blue insulated bottle with a black lid. I don't remember if there are stickers on it.",
    },
    {
      label: "Sample 3 (Likely Mismatch)",
      found: {
        itemName: "Silver Apple MacBook Air M2 (13-inch)",
        category: "Electronics",
        brand: "Apple",
        color: "Silver",
        foundDate: "2026-11-30",
        foundTime: "09:20",
        foundLocation: "Main Cafeteria - Corner Booth",
        currentLocation: "IT Helpdesk",
        description:
          "13-inch Silver MacBook Air in a clear plastic shell case.",
        identifyingDetails:
          "Green 'Code & Coffee' sticker on the top lid and a blue keyboard cover.",
        finderName: finder.name,
        finderContact: finder.email,
        user: finder._id,
        reportedBy: finder.name,
        reportedByEmail: finder.email,
        status: "Verified",
        verificationStatus: "Verified",
      },
      lost: {
        itemName: "Dell XPS 15 Laptop",
        category: "Electronics",
        brand: "Dell",
        color: "Matte Black",
        lostDate: "2026-11-29",
        lostTime: "17:00",
        location: "Engineering Auditorium",
        description: "Black 15-inch Dell XPS laptop in a black neoprene sleeve.",
        identifyingDetails: "Cracked left hinge and no stickers on the lid.",
        user: student._id,
        reportedBy: student.name,
        reportedByEmail: student.email,
        status: "Searching",
      },
      claimMessage:
        "I think this might be my laptop that I lost after my lecture.",
      proofDetails:
        "It's a black Dell XPS 15-inch with a cracked left hinge and no stickers on it.",
    },
  ];

  console.log("\nRunning Groq AI verification on 3 sample claims...\n");

  for (const s of samples) {
    const foundDoc = await FoundItem.create(s.found);
    const lostDoc = await LostItem.create(s.lost);

    const aiResult = await verifyClaimWithAI({
      foundItem: foundDoc.toJSON(),
      claimDescription: s.claimMessage,
      proofDetails: s.proofDetails,
      lostItem: lostDoc.toJSON(),
    });

    const claimDoc = await Claim.create({
      lostItem: lostDoc._id,
      lostItemId: String(lostDoc._id),
      lostItemName: lostDoc.itemName,
      foundItem: foundDoc._id,
      foundItemId: String(foundDoc._id),
      foundItemName: foundDoc.itemName,
      itemName: foundDoc.itemName,
      claimant: student._id,
      claimantName: student.name,
      claimantEmail: student.email,
      claimantStudentId: student.studentId,
      message: s.claimMessage,
      proofDetails: s.proofDetails,
      matchScore: aiResult.score ?? 0,
      aiVerificationScore: aiResult.score,
      aiVerdict: aiResult.verdict,
      aiMatchingPoints: aiResult.matchingPoints || [],
      aiConflictingPoints: aiResult.conflictingPoints || [],
      aiReasoning: aiResult.reasoning || null,
      aiVerifiedAt: aiResult.score !== null ? new Date() : null,
      status: "Pending Review",
      recoveryStatus: "Claim Under Review",
    });

    await FoundItem.findByIdAndUpdate(foundDoc._id, {
      $set: {
        claimStatus: "Claim Submitted",
        recoveryStatus: "Claim Under Review",
      },
    });

    console.log(`=== ${s.label} ===`);
    console.log(`Claim ID: ${claimDoc._id}`);
    console.log(`Found Item: ${foundDoc.itemName}`);
    console.log(`AI Score: ${aiResult.score}% | Verdict: ${aiResult.verdict}`);
    console.log(`Matching Points:`, aiResult.matchingPoints);
    console.log(`Conflicting Points:`, aiResult.conflictingPoints);
    console.log(`Reasoning: ${aiResult.reasoning}\n`);
  }

  await mongoose.disconnect();
  console.log("Done seeding 3 sample items and AI-verified claims.");
}

main().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
