import Toybox.Application;
import Toybox.Application.Storage;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

class GrowView extends WatchUi.WatchFace {

    // Only the current picture is kept in memory.
    private var _pictureId as ResourceId?;
    private var _picture as BitmapReference or BitmapResource or Null;

    function initialize() {
        WatchFace.initialize();
    }

    function onUpdate(dc as Dc) as Void {
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        var clock = System.getClockTime();
        var time = timeText(clock.hour, clock.min, System.getDeviceSettings().is24Hour);
        if (System.getDisplayMode() == System.DISPLAY_MODE_HIGH_POWER) {
            drawFull(dc, time);
        } else {
            drawAlwaysOn(dc, time, clock.min);
        }
    }

    function onEnterSleep() as Void {
        WatchUi.requestUpdate();
    }

    function onExitSleep() as Void {
        WatchUi.requestUpdate();
    }

    private function drawFull(dc as Dc, time as String) as Void {
        var centerX = dc.getWidth() / 2;
        var height = dc.getHeight();
        drawText(dc, centerX, height * 13 / 100, Graphics.FONT_NUMBER_MILD, time, Graphics.COLOR_WHITE);

        var tree = Storage.getValue(KEY_TREE);
        var fetchedAt = Storage.getValue(KEY_FETCHED_AT);
        if (!(tree instanceof Dictionary) || !(fetchedAt instanceof Number)) {
            var error = Storage.getValue(KEY_ERROR);
            var rejected = error instanceof Number && error == 401;
            drawText(dc, centerX, height / 2, Graphics.FONT_TINY, rejected ? "Token rejected" : "Waiting for phone", Graphics.COLOR_LT_GRAY);
            return;
        }

        var id = treePicture(tree["tree"], tree["stage"], tree["cond"]);
        if (id != null && !id.equals(_pictureId)) {
            _picture = WatchUi.loadResource(id) as BitmapReference or BitmapResource;
            _pictureId = id;
        }
        if (id != null && _picture != null) {
            dc.drawBitmap(centerX - _picture.getWidth() / 2, height * 24 / 100, _picture);
        }

        drawText(dc, centerX, height * 88 / 100, Graphics.FONT_TINY, tree["growth"] + " workouts", Graphics.COLOR_WHITE);
        var stale = staleText(fetchedAt, Time.now().value());
        if (stale != null) {
            drawText(dc, centerX, height * 95 / 100, Graphics.FONT_XTINY, stale, Graphics.COLOR_LT_GRAY);
        }
    }

    // Always-on mode allows under 10% of full brightness and wears out pixels that stay lit,
    // so show only a gray time and move it a few pixels every minute.
    private function drawAlwaysOn(dc as Dc, time as String, minute as Number) as Void {
        var shiftX = (minute % 3 - 1) * 4;
        var shiftY = (minute / 3 % 3 - 1) * 4;
        drawText(dc, dc.getWidth() / 2 + shiftX, dc.getHeight() / 2 + shiftY, Graphics.FONT_NUMBER_MEDIUM, time, Graphics.COLOR_LT_GRAY);
    }

    private function drawText(dc as Dc, x as Number, y as Number, font as FontDefinition, text as String, color as ColorType) as Void {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, font, text, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}
