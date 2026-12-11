"use strict";

(function(angular) {
	angular.module("wcm-participation_1.1.9.factories", []);
	angular.module("wcm-participation_1.1.9.services", ["wcm-participation_1.1.9.factories"]);
	angular.module("wcm-participation_1.1.9.controllers", ["wcm-participation_1.1.9.services"]);
	angular.module("wcm-participation_1.1.9.directives", ["wcm-participation_1.1.9.controllers"]);

	angular.module("wcm-participation_1.1.9", [

		"pelorus.services",

		"wcm-participation_1.1.9.factories",
		"wcm-participation_1.1.9.services",
		"wcm-participation_1.1.9.controllers",
		"wcm-participation_1.1.9.directives",

	])
		.run([function() {
			console.log("Participation module is loaded and available!"); // eslint-disable-line no-console
		}]);
})(window.angular);

