const technicianDepartments = new Set(["cleaning", "electrical", "plumbing", "furniture", "water", "others"]);

function validateStaffDetails(values, role, existing) {
  const changed = (field) => values[field] !== undefined &&
    (!existing || typeof values[field] !== "string" || values[field].trim() !== String(existing[field] ?? "").trim());
  const bounded = (field, max) => typeof values[field] === "string" &&
    values[field].trim().length > 0 && values[field].trim().length <= max;

  if ((!existing || changed("name")) && !bounded("name", 100)) return "Enter a name of 1 to 100 characters.";
  if ((!existing || changed("email")) && (!bounded("email", 254) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim()))) {
    return "Enter a valid email address of up to 254 characters.";
  }

  if (role === "Technician") {
    if (!existing && !bounded("techId", 40)) return "Enter a technician ID of 1 to 40 characters.";
    if ((!existing || changed("phone")) && (typeof values.phone !== "string" || !/^\d{10}$/.test(values.phone.trim()))) {
      return "Enter a 10-digit technician phone number.";
    }
    if ((!existing || changed("department")) &&
      (!bounded("department", 40) || !technicianDepartments.has(values.department.trim().toLowerCase()))) {
      return "Select a valid technician department.";
    }
  } else if (changed("phone") && values.phone !== null && values.phone !== "") {
    if (typeof values.phone !== "string") return "Enter a valid phone number.";
    const phone = values.phone.trim();
    if (role === "HOD") {
      if (phone && !/^\d{1,10}$/.test(phone)) return "Enter a phone number with up to 10 digits.";
    } else if (phone && (phone.length > 20 || !/^\+?[\d ().-]+$/.test(phone) || !/^\d{7,15}$/.test(phone.replace(/\D/g, "")))) {
      return "Enter a phone number with 7 to 15 digits and up to 20 characters.";
    }
  }

  if (role === "HOD") {
    if ((!existing || changed("facultyId")) && !bounded("facultyId", 40)) return "Enter a faculty ID of 1 to 40 characters.";
    if (changed("academicYear") && values.academicYear !== null &&
      (typeof values.academicYear !== "string" || values.academicYear.trim().length > 24)) {
      return "Academic year must be 24 characters or fewer.";
    }
  }

  return null;
}

module.exports = validateStaffDetails;
