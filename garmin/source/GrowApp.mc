import Toybox.Application;
import Toybox.Application.Storage;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// Storage keys. The tree's own values come straight from /v1/tree.
(:background) const KEY_TREE = "tree";
(:background) const KEY_FETCHED_AT = "fetchedAt";
(:background) const KEY_ERROR = "error";

(:background) const REFRESH_SECONDS = 15 * 60;

// Garmin loads this class in the background too. The methods marked disableBackgroundCheck
// only ever run in the watch face itself.
(:background)
class GrowApp extends Application.AppBase {

    function initialize() {
        AppBase.initialize();
    }

    (:typecheck(disableBackgroundCheck))
    function getInitialView() as [Views] or [Views, InputDelegates] {
        scheduleFetch();
        return [new GrowView()];
    }

    function getServiceDelegate() as [ServiceDelegate] {
        return [new FetchDelegate()];
    }

    // Called after each background fetch: the tree, or a Number error code.
    (:typecheck(disableBackgroundCheck))
    function onBackgroundData(data as Application.PersistableType) as Void {
        if (data instanceof Dictionary) {
            Storage.setValue(KEY_TREE, data as Dictionary<Storage.KeyType, Storage.ValueType>);
            Storage.setValue(KEY_FETCHED_AT, Time.now().value());
            Storage.deleteValue(KEY_ERROR);
        } else if (data instanceof Number) {
            Storage.setValue(KEY_ERROR, data);
        }
        Background.registerForTemporalEvent(new Time.Duration(REFRESH_SECONDS));
        WatchUi.requestUpdate();
    }

    // With nothing to show yet, fetch as soon as the system allows. Otherwise every 15 minutes.
    private function scheduleFetch() as Void {
        if (Storage.getValue(KEY_TREE) != null) {
            Background.registerForTemporalEvent(new Time.Duration(REFRESH_SECONDS));
            return;
        }
        var soonest = Time.now();
        var last = Background.getLastTemporalEventTime();
        if (last != null) {
            // Runs must be at least 5 minutes apart, or registering throws.
            var allowed = last.add(new Time.Duration(5 * 60));
            if (allowed.greaterThan(soonest)) {
                soonest = allowed;
            }
        }
        Background.registerForTemporalEvent(soonest);
    }
}
