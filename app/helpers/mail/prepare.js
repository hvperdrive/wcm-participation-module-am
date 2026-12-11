const R = require("ramda");
const Q = require("q");
const path = require("path");
const fs = require("fs");
const MailHelper = require("wcm-mail-helper");
const icalGenerator = require("ical-generator");

const translator = require(path.join(process.cwd(), "/app/helpers/translator"));
const queries = require("../queries");
const variables = require("../variables");
const subjectHelper = require("./subject");
const baseTemplate = fs.readFileSync(path.join(__dirname, "./templates/baseLayout.html")).toString();

const TYPE_REMIND = "TYPE_REMIND"; // Reminder e-mail for event
const TYPE_CONFIRM = "TYPE_CONFIRM"; // Confirm e-mail for user that has subscribed
const TYPE_MAP = {
	[TYPE_REMIND]: {
		subject: "emailReminderSubject",
		template: "templateReminderEmail",
	},
	[TYPE_CONFIRM]: {
		subject: "emailConfirmSubject",
		template: "templateConfirmEmail",
	},
};

// GETTERS
const getParticipationId = R.pathOr(false, ["data", "participation"]);
const getApplicationEmail = R.pathOr(false, ["data", "email"]);
const getParticipationTemplate = (item, type) => {
	const fieldId = R.pathOr(TYPE_MAP[TYPE_CONFIRM].template, [type, "template"])(TYPE_MAP);

	return R.pathOr(false, ["fields", fieldId, "nl"])(item);
};
const getParticipationSubject = (item, type) => {
	const fieldId = R.pathOr(TYPE_MAP[TYPE_CONFIRM].subject, [type, "subject"])(TYPE_MAP);

	return subjectHelper.getTemplate(item, fieldId);
};
const getApplicationTimeslot = R.pathOr(false, ["data", "applicationTimeslot"]);
const getParticipationFields = R.compose(
	R.omit([
		"templateConfirmEmail",
		"templateReminderEmail",
		"emailConfirmSubject",
		"emailReminderSubject",
		"reminderMailDateTime",
		"timelineLabel",
		"documents",
	]),
	R.pathOr({}, ["fields"])
);

const getParticipationEndDate = (participation) => R.pathOr(null, ["fields", "endDate"])(participation);
const getParticipationStartDate = (participation) => R.pathOr(null, ["fields", "beginDate"])(participation);
const getParticipationTitle = (participation)=> R.pathOr("Antwerpen Morgen event", ["fields", "title", "nl"])(participation);
const getParticipationIntro = (participation)=> R.pathOr("", ["fields", "intro", "nl"])(participation);

const getICalEvent = (participation) => ({
	filename: "event.ics",
	method: "PUBLISH",
	content: icalGenerator({
		domain: "antwerpenmorgen.be",
		prodId: {
			company: "Antwerpen",
			product: "Antwerpen Morgen",
			language: "NL",
		},
		timezone: "Europe/Brussels",
		method: "PUBLISH",
		events: [{
			start: getParticipationStartDate(participation),
			end: getParticipationEndDate(participation),
			summary: getParticipationTitle(participation),
			description: getParticipationIntro(participation),
		}],
	}).toString(),
});

const brandingMap = {
	"website": {
		brandingLogo: "https://www.antwerpenmorgen.be/style/img/a-logo.jpg",
		brandingTitle: "Antwerpen Morgen",
	},
	"dgv-website": {
		brandingLogo: "https://degroteverbinding.be/style/img/dgv-logo.png",
		brandingTitle: "De Grote Verbinding",
	},
};

const mapToMailData = (applicationEmail, participation, type, application, additionalData, omitTimeslot) => {
	const subject = getParticipationSubject(participation, type);
	// The timeslot is the choice of one applicant, so it is left out of mails that are not for that applicant
	const timeslot = omitTimeslot ? false : getApplicationTimeslot(application);
	const template = getParticipationTemplate(participation, type);
	const medium = R.pathOr("website", ["meta", "medium"])(application);
	const proclaimerUrl = R.path(["email", "variables", medium === "website" ? "proclaimerUrl" : "dgvProclaimerUrl"], variables.get());
	const branding = R.prop(medium)(brandingMap);

	// No template or subject set => skip
	if (!template || !subject) {
		return Q.when(null);
	}

	const data = R.compose(
		R.merge(R.__, { proclaimerUrl }),
		R.merge(R.__, additionalData || {}),
		R.merge(R.__, branding || {}),
		R.curry(translator)(R.__, "nl"),
		getParticipationFields
	)(participation);

	return Q.all([
		MailHelper.generateHtmlFromTemplate({ template: subject, data }),
		MailHelper.generateHtmlFromTemplate({ template, data }),
	]).then((result) => ({
		medium,
		to: applicationEmail,
		subject: subjectHelper.addTimeslot(result[0], timeslot),
		template: baseTemplate,
		data: Object.assign(data, { body: result[1] }),
		icalEvent: getICalEvent(participation),
	}));
};

const createFinalRemindMailData = (data) => {
	const participation = R.pathOr(false, [0, "data", "participation"])(data);
	const application = R.pathOr(false, [0])(data);

	const to = R.path(["email", "variables", "confirmEmails"], variables.get());
	const medium = R.pathOr("website", ["meta", "medium"])(application);
	const proclaimerUrl = R.path(["email", "variables", medium === "website" ? "proclaimerUrl" : "dgvProclaimerUrl"], variables.get());
	const branding = R.prop(medium)(brandingMap);

	if (!participation || !to) {
		return Q.when(null);
	}

	return mapToMailData(
		to,
		participation,
		TYPE_REMIND,
		application,
		{
			preMessage: "De volgend reminder e-mail werd succesvol verstuurd naar de ingeschreven personen",
			proclaimerUrl,
			branding,
		},
		true
	).then((mailData) => Object.assign({}, mailData, { medium }, {
		subject: "Reminder e-mail succesvol verzonden: " + mailData.subject,
	}));
};

module.exports.confirm = (application) => {
	const participationId = getParticipationId(application);
	const applicationEmail = getApplicationEmail(application);

	if (!participationId) {
		throw { status: 500, msg: "Invalid application before sending confirm mail" };
	}

	// No email set => skip
	if (!applicationEmail) {
		return Q.when(null);
	}

	return queries.getParticipationInfo(participationId)
		.then((participation) => mapToMailData(applicationEmail, participation, TYPE_CONFIRM, application));
};

module.exports.remind = (application, participation) => {
	const applicationEmail = getApplicationEmail(application);

	if (!participation) {
		throw { status: 500, msg: "Invalid application before sending remind mail" };
	}

	// No email set => skip
	if (!applicationEmail) {
		return Q.when(null);
	}

	return mapToMailData(applicationEmail, participation, TYPE_REMIND, application);
};

module.exports.remindConfirm = (participation, application) => {
	if (!participation) {
		throw { status: 500, msg: "Invalid application before sending remind confirm mail" };
	}

	return createFinalRemindMailData(participation, application);
};
