const R = require("ramda");

/**
 * Get the subject template of a participation mail.
 *
 * @param {Object} participation The participation content item.
 * @param {String} fieldId The field that holds the subject (confirm or reminder).
 * @returns {String|Boolean} The subject template, or false when there is none.
 */
module.exports.getTemplate = (participation, fieldId) => R.pathOr(false, ["fields", fieldId, "nl"])(participation) || false;

/**
 * Add the timeslot of an applicant to a rendered subject.
 *
 * The timeslot is user input. Add it after the subject template is rendered,
 * so that it is never interpreted as a template.
 *
 * @param {String} subject The rendered subject.
 * @param {String} [timeslot] The timeslot the applicant chose.
 * @returns {String} The subject, with the timeslot when there is one.
 */
module.exports.addTimeslot = (subject, timeslot) => {
	if (typeof timeslot !== "string") {
		return subject;
	}

	// The subject is a mail header, so it can not contain line breaks
	const cleanTimeslot = timeslot.replace(/[\r\n]+/g, " ").trim();

	return cleanTimeslot ? subject + " - " + cleanTimeslot : subject;
};
