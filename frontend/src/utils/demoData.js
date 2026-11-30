const LOST_STORAGE_KEY = "campusFindLostReports";
const FOUND_STORAGE_KEY = "campusFindFoundReports";

export function seedDemoItemsForUser(userEmail) {
  const email = String(userEmail || "demo@campus.edu").trim().toLowerCase();
  const userName =
    localStorage.getItem("campusFindUserName") || "Campus Student";

  const existingLost = JSON.parse(
    localStorage.getItem(LOST_STORAGE_KEY) || "[]"
  );
  const existingFound = JSON.parse(
    localStorage.getItem(FOUND_STORAGE_KEY) || "[]"
  );

  const demoPairs = [
    {
      lost: {
        id: "demo-lost-sony-xm4",
        itemName: "Sony WH-1000XM4 Headphones",
        category: "Electronics",
        brand: "Sony",
        color: "Black",
        lostDate: "2026-11-29",
        lostTime: "13:45",
        lostLocation: "Central Library 2nd Floor",
        location: "Central Library 2nd Floor",
        description:
          "Left my black Sony XM4 wireless headphones in a dark grey zip case at a study table.",
        identifyingDetails:
          "Small NASA sticker on the right earcup and initials A.S. inside the case.",
        reportedBy: userName,
        reportedByEmail: email,
        status: "Searching",
        claimStatus: "Open",
        createdAt: new Date(Date.now() - 86400000).toISOString(),
      },
      found: {
        id: "demo-found-sony-xm4",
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
        finderName: "Priya Nair",
        finderContact: "priya.nair@campus.edu",
        reportedBy: "Priya Nair",
        reportedByEmail: "priya.nair@campus.edu",
        status: "Verified",
        verificationStatus: "Verified",
        claimStatus: "Not Claimed",
        createdAt: new Date(Date.now() - 82800000).toISOString(),
      },
    },
    {
      lost: {
        id: "demo-lost-hydro-flask",
        itemName: "Blue Hydro Flask Water Bottle",
        category: "Accessories",
        brand: "Hydro Flask",
        color: "Blue",
        lostDate: "2026-11-28",
        lostTime: "10:30",
        lostLocation: "Science Block",
        location: "Science Block",
        description:
          "Lost my blue metal insulated water bottle somewhere near Science Block.",
        identifyingDetails: "Black straw lid.",
        reportedBy: userName,
        reportedByEmail: email,
        status: "Searching",
        claimStatus: "Open",
        createdAt: new Date(Date.now() - 172800000).toISOString(),
      },
      found: {
        id: "demo-found-hydro-flask",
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
        finderName: "Rohan Verma",
        finderContact: "rohan.verma@campus.edu",
        reportedBy: "Rohan Verma",
        reportedByEmail: "rohan.verma@campus.edu",
        status: "Verified",
        verificationStatus: "Verified",
        claimStatus: "Not Claimed",
        createdAt: new Date(Date.now() - 169200000).toISOString(),
      },
    },
    {
      lost: {
        id: "demo-lost-macbook-air",
        itemName: "Apple MacBook Air M2 Laptop",
        category: "Electronics",
        brand: "Apple",
        color: "Silver",
        lostDate: "2026-11-30",
        lostTime: "09:00",
        lostLocation: "Main Cafeteria",
        location: "Main Cafeteria",
        description:
          "13-inch Silver MacBook Air left at a corner booth in the cafeteria.",
        identifyingDetails:
          "Clear plastic shell case, green Code & Coffee sticker, blue keyboard cover.",
        reportedBy: userName,
        reportedByEmail: email,
        status: "Searching",
        claimStatus: "Open",
        createdAt: new Date(Date.now() - 14400000).toISOString(),
      },
      found: {
        id: "demo-found-macbook-air",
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
        finderName: "Ananya Sen",
        finderContact: "ananya.sen@campus.edu",
        reportedBy: "Ananya Sen",
        reportedByEmail: "ananya.sen@campus.edu",
        status: "Verified",
        verificationStatus: "Verified",
        claimStatus: "Not Claimed",
        createdAt: new Date(Date.now() - 10800000).toISOString(),
      },
    },
  ];

  const existingLostIds = new Set(existingLost.map((i) => i.id));
  const existingFoundIds = new Set(existingFound.map((i) => i.id));

  const newLost = [
    ...existingLost,
    ...demoPairs.map((p) => p.lost).filter((i) => !existingLostIds.has(i.id)),
  ];
  const newFound = [
    ...existingFound,
    ...demoPairs.map((p) => p.found).filter((i) => !existingFoundIds.has(i.id)),
  ];

  localStorage.setItem(LOST_STORAGE_KEY, JSON.stringify(newLost));
  localStorage.setItem(FOUND_STORAGE_KEY, JSON.stringify(newFound));

  return { lostCount: newLost.length, foundCount: newFound.length };
}
