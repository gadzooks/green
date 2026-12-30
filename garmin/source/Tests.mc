import Toybox.Lang;
import Toybox.Test;

(:test)
function picksAPictureForEveryState(logger as Logger) as Boolean {
    var conditions = ["thriving", "okay", "drooping", "wilted"];
    for (var stage = 0; stage < 6; stage++) {
        for (var i = 0; i < conditions.size(); i++) {
            Test.assert(treePicture(stage, conditions[i]) != null);
        }
    }
    return true;
}

(:test)
function survivesUnknownStates(logger as Logger) as Boolean {
    Test.assert(treePicture(6, "okay") == null);
    Test.assert(treePicture(-1, "okay") == null);
    Test.assert(treePicture(1, "singing") == null);
    Test.assert(treePicture(null, null) == null);
    return true;
}

(:test)
function marksDataStaleAfterSixHours(logger as Logger) as Boolean {
    Test.assert(staleText(0, 6 * 3600 - 1) == null);
    Test.assertEqual(staleText(0, 6 * 3600) as String, "6h old");
    Test.assertEqual(staleText(0, 72 * 3600) as String, "3d old");
    return true;
}

(:test)
function formatsTheTime(logger as Logger) as Boolean {
    Test.assertEqual(timeText(0, 5, false), "12:05");
    Test.assertEqual(timeText(13, 30, false), "1:30");
    Test.assertEqual(timeText(13, 30, true), "13:30");
    return true;
}
