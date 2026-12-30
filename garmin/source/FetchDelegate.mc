import Toybox.Application;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.PersistedContent;
import Toybox.System;

// Runs on its own with 64 KB of memory and 30 seconds, so it only fetches and hands over.
(:background)
class FetchDelegate extends System.ServiceDelegate {

    function initialize() {
        ServiceDelegate.initialize();
    }

    function onTemporalEvent() as Void {
        var url = Application.Properties.getValue("ApiUrl") as String;
        var token = Application.Properties.getValue("ReadToken") as String;
        Communications.makeWebRequest(
            url + "/v1/tree",
            null,
            {
                :method => Communications.HTTP_REQUEST_METHOD_GET,
                :headers => { "Authorization" => "Bearer " + token },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onResponse)
        );
    }

    function onResponse(code as Number, data as Dictionary or String or PersistedContent.Iterator or Null) as Void {
        if (code == 200 && data instanceof Dictionary) {
            Background.exit(data as Dictionary<Application.PropertyKeyType, Application.PropertyValueType>);
        } else {
            Background.exit(code);
        }
    }
}
