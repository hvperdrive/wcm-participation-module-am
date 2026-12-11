"use strict";

const expect = require("chai").expect;

const subjectHelper = require("../../../../app/helpers/mail/subject");

const getParticipation = (fields) => ({
	fields: Object.assign({
		emailConfirmSubject: { nl: "Confirm subject" },
		emailReminderSubject: { nl: "Reminder subject" },
		// The participation holds every timeslot that can be chosen
		applicationTimeslot: { nl: [{ value: "Timeslot 1" }, { value: "Timeslot 2" }] },
	}, fields),
});

describe("Mail subject", () => {
	describe("getTemplate", () => {
		it("Should return the subject of the field that is asked for", () => {
			expect(subjectHelper.getTemplate(getParticipation(), "emailConfirmSubject")).to.equal("Confirm subject");
			expect(subjectHelper.getTemplate(getParticipation(), "emailReminderSubject")).to.equal("Reminder subject");
		});

		it("Should return false when the participation has no subject", () => {
			expect(subjectHelper.getTemplate(getParticipation({ emailConfirmSubject: { nl: "" } }), "emailConfirmSubject")).to.be.false;
			expect(subjectHelper.getTemplate({ fields: {} }, "emailConfirmSubject")).to.be.false;
			expect(subjectHelper.getTemplate(null, "emailConfirmSubject")).to.be.false;
		});
	});

	describe("addTimeslot", () => {
		it("Should add the timeslot the applicant chose", () => {
			expect(subjectHelper.addTimeslot("Confirm subject", "Timeslot 2")).to.equal("Confirm subject - Timeslot 2");
		});

		it("Should return the subject when there is no timeslot", () => {
			expect(subjectHelper.addTimeslot("Confirm subject", "")).to.equal("Confirm subject");
			expect(subjectHelper.addTimeslot("Confirm subject", "   ")).to.equal("Confirm subject");
			expect(subjectHelper.addTimeslot("Confirm subject", false)).to.equal("Confirm subject");
			expect(subjectHelper.addTimeslot("Confirm subject", undefined)).to.equal("Confirm subject");
			expect(subjectHelper.addTimeslot("Confirm subject", null)).to.equal("Confirm subject");
		});

		it("Should ignore a timeslot that is not a string", () => {
			const timeslots = getParticipation().fields.applicationTimeslot.nl;

			expect(subjectHelper.addTimeslot("Confirm subject", timeslots)).to.equal("Confirm subject");
			expect(subjectHelper.addTimeslot("Confirm subject", { value: "Timeslot 1" })).to.equal("Confirm subject");
		});

		it("Should remove surrounding whitespace and line breaks from the timeslot", () => {
			expect(subjectHelper.addTimeslot("Confirm subject", "  Timeslot 1 \n")).to.equal("Confirm subject - Timeslot 1");
			expect(subjectHelper.addTimeslot("Confirm subject", "Timeslot 1\r\nBcc: someone")).to.equal("Confirm subject - Timeslot 1 Bcc: someone");
		});

		it("Should keep template syntax in the timeslot as plain text", () => {
			expect(subjectHelper.addTimeslot("Confirm subject", "{{ title }}")).to.equal("Confirm subject - {{ title }}");
		});
	});
});
