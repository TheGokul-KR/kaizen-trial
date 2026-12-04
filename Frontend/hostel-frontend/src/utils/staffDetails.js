export const optionalStaffPhonePattern = String.raw`(?=(?:\D*\d){7,15}\D*$)\+?[\d \(\).\-]+`;
export const optionalStaffPhoneHint = "Use 7 to 15 digits. Spaces and a leading + are allowed. Maximum 20 characters.";
