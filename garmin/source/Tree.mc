import Toybox.Lang;

const STALE_SECONDS = 6 * 60 * 60;

// Which bundled picture shows this state, or null if the server sent something unknown.
function treePicture(stage as Object?, cond as Object?) as ResourceId? {
    var pictures = {
        "thriving" => [Rez.Drawables.tree_0_thriving, Rez.Drawables.tree_1_thriving, Rez.Drawables.tree_2_thriving,
            Rez.Drawables.tree_3_thriving, Rez.Drawables.tree_4_thriving, Rez.Drawables.tree_5_thriving],
        "okay" => [Rez.Drawables.tree_0_okay, Rez.Drawables.tree_1_okay, Rez.Drawables.tree_2_okay,
            Rez.Drawables.tree_3_okay, Rez.Drawables.tree_4_okay, Rez.Drawables.tree_5_okay],
        "drooping" => [Rez.Drawables.tree_0_drooping, Rez.Drawables.tree_1_drooping, Rez.Drawables.tree_2_drooping,
            Rez.Drawables.tree_3_drooping, Rez.Drawables.tree_4_drooping, Rez.Drawables.tree_5_drooping],
        "wilted" => [Rez.Drawables.tree_0_wilted, Rez.Drawables.tree_1_wilted, Rez.Drawables.tree_2_wilted,
            Rez.Drawables.tree_3_wilted, Rez.Drawables.tree_4_wilted, Rez.Drawables.tree_5_wilted]
    } as Dictionary<Object, Array<ResourceId>>;
    if (cond == null || !(stage instanceof Number)) {
        return null;
    }
    var stages = pictures[cond];
    if (stages == null || stage < 0 || stage >= stages.size()) {
        return null;
    }
    return stages[stage];
}

// Null while the data is fresh, otherwise its age as short text.
function staleText(fetchedAt as Number, now as Number) as String? {
    var age = now - fetchedAt;
    if (age < STALE_SECONDS) {
        return null;
    }
    var hours = age / 3600;
    return hours < 48 ? hours + "h old" : (hours / 24) + "d old";
}

function timeText(hour as Number, minute as Number, is24Hour as Boolean) as String {
    if (!is24Hour) {
        hour = hour % 12 == 0 ? 12 : hour % 12;
    }
    return hour + ":" + minute.format("%02d");
}
