"""Sample preprocessing. Python 3.12, mediapipe 0.10.32 and opencv-python.
Run python tools/pose.py dist/media/*.mp4 from the repository root."""
from pathlib import Path
import sys,json
import cv2, mediapipe as mp
from mediapipe.tasks import python
from mediapipe.tasks.python import vision as V
options = V.PoseLandmarkerOptions(
    base_options=python.BaseOptions(model_asset_path="full.task"),
    running_mode=V.RunningMode.VIDEO, num_poses=1, min_pose_detection_confidence=.5,
    min_pose_presence_confidence=.5, min_tracking_confidence=.5)
for name in sys.argv[1:]:
    capture=cv2.VideoCapture(name)
    fps=capture.get(cv2.CAP_PROP_FPS)
    data=[]
    with V.PoseLandmarker.create_from_options(options) as model:
        while (item:=capture.read())[0]:
            rgb=cv2.cvtColor(item[1],cv2.COLOR_BGR2RGB)
            image=mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            result=model.detect_for_video(image,round(1000*len(data)/fps))
            data.append([[round(x.x,5),round(x.y,5),round(x.visibility,3)] for x in result.pose_landmarks[0]] if result.pose_landmarks else None)
    capture.release()
    print(name,fps,len(data),sum(x is not None for x in data))
    Path(name).with_suffix('.json').write_text(json.dumps(dict(fps=fps,width=rgb.shape[1],height=rgb.shape[0],frames=data),separators=(',',':')))
